import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import dayjs from 'dayjs';
import { resolveDeviceStatus, categoryMatches } from './deviceCategories';

/*
 * فیلتر سراسری لیست دستگاه‌ها و نقشه (requirement #3):
 * علاوه بر فیلترهای قبلی (وضعیت/گروه/جیوفنس)، دسته انتخاب‌شده در ستون فیلترها
 * (rail) نیز روی نتایج اعمال می‌شود. با filterMap=true موقعیت‌های ارسالی به
 * نقشه فقط شامل دستگاه‌های منطبق با فیلتر دسته خواهند بود، بنابراین انتخاب هر
 * فیلتر در ستون فیلترها، دستگاه‌های نمایش داده‌شده روی نقشه را هم فیلتر می‌کند.
 */
export default (
  keyword,
  filter,
  filterSort,
  filterMap,
  positions,
  setFilteredDevices,
  setFilteredPositions,
  category = 'all',
) => {
  const groups = useSelector((state) => state.groups.items);
  const devices = useSelector((state) => state.devices.items);

  useEffect(() => {
    const deviceGroups = (device) => {
      const groupIds = [];
      let { groupId } = device;
      while (groupId) {
        groupIds.push(groupId);
        groupId = groups[groupId]?.groupId || 0;
      }
      return groupIds;
    };

    const nowMs = Date.now();
    const filtered = Object.values(devices)
      // فیلتر دسته‌بندی ستون فیلترها (rail) — روی جدول و نقشه اعمال می‌شود
      .filter((device) => categoryMatches(device, positions[device.id], category, nowMs))
      // فیلتر وضعیت بر اساس وضعیت یکپارچه دستگاه
      .filter(
        (device) =>
          !filter.statuses.length ||
          filter.statuses.includes(resolveDeviceStatus(device, positions[device.id], nowMs)),
      )
      .filter(
        (device) =>
          !filter.groups.length || deviceGroups(device).some((id) => filter.groups.includes(id)),
      )
      .filter(
        (device) =>
          !filter.geofences.length ||
          (positions[device.id]?.geofenceIds || []).some((id) => filter.geofences.includes(id)),
      )
      .filter((device) => {
        const lowerCaseKeyword = keyword.toLowerCase();
        return [device.name, device.uniqueId, device.phone, device.model, device.contact].some(
          (s) => s && s.toLowerCase().includes(lowerCaseKeyword),
        );
      });
    switch (filterSort) {
      case 'name':
        filtered.sort((device1, device2) => device1.name.localeCompare(device2.name));
        break;
      case 'lastUpdate':
        filtered.sort((device1, device2) => {
          const time1 = device1.lastUpdate ? dayjs(device1.lastUpdate).valueOf() : 0;
          const time2 = device2.lastUpdate ? dayjs(device2.lastUpdate).valueOf() : 0;
          return time2 - time1;
        });
        break;
      default:
        break;
    }
    setFilteredDevices(filtered);
    setFilteredPositions(
      filterMap
        ? filtered.map((device) => positions[device.id]).filter(Boolean)
        : Object.values(positions),
    );
  }, [
    keyword,
    filter,
    filterSort,
    filterMap,
    category,
    groups,
    devices,
    positions,
    setFilteredDevices,
    setFilteredPositions,
  ]);
};
