import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Typography, FormControlLabel, Checkbox, TextField, Button } from '@mui/material';
import SectionCard from './components/SectionCard';
import FileInput from '../common/components/FileInput';
import EditItemView from './components/EditItemView';
import EditAttributesCard from './components/EditAttributesCard';
import SelectField from '../common/components/SelectField';
import JalaliDateTimeField from '../common/components/JalaliDateTimeField';
import deviceCategories from '../common/util/deviceCategories';
import { useTranslation } from '../common/components/LocalizationProvider';
import useDeviceAttributes from '../common/attributes/useDeviceAttributes';
import { useManager } from '../common/util/permissions';
import SettingsMenu from './components/SettingsMenu';
import useCommonDeviceAttributes from '../common/attributes/useCommonDeviceAttributes';
import { useCatch } from '../reactHelper';
import ServerQrCodeDialog from '../common/components/ServerQrCodeDialog';
import fetchOrThrow from '../common/util/fetchOrThrow';

const DevicePage = () => {
  const t = useTranslation();

  const manager = useManager();

  const commonDeviceAttributes = useCommonDeviceAttributes(t);
  const deviceAttributes = useDeviceAttributes(t);

  const [searchParams] = useSearchParams();
  const uniqueId = searchParams.get('uniqueId');

  const [item, setItem] = useState(uniqueId ? { uniqueId } : null);
  const [showQr, setShowQr] = useState(false);
  const [uploading, setUploading] = useState(false);

  /*
   * نگارش مقاوم مقدار «کدینگ» (رفع باگ ذخیره‌نشدن کدینگ):
   * مقدار این فیلد همیشه به‌صورت رشته خوانده و نوشته می‌شود تا در هر وضعیتی
   * (بودن/نبودن آبجکت attributes، عددی بودن مقدار قبلی یا رشته‌بودن آن) رفتار
   * فیلد و اعتبارسنجی پایدار بماند؛ قبلاً اگر attributes تعریف‌نشده بود یا
   * مقدار غیررشته‌ای ذخیره شده بود، اعتبارسنجی (trim روی غیررشته) خطا می‌داد
   * و دکمه ذخیره غیرفعال می‌ماند.
   */
  const getCoding = (current) => {
    const value = current?.attributes?.coding;
    return value == null ? '' : String(value);
  };

  const setCoding = (current, value) => ({
    ...current,
    attributes: { ...(current.attributes || {}), coding: value },
  });

  const handleFileInput = useCatch(async (newFile, type) => {
    const attribute = type === 'icon' ? 'deviceIcon' : 'deviceImage';
    if (newFile && item?.id) {
      setUploading(true);
      try {
        const response = await fetchOrThrow(`api/devices/${item.id}/${type}`, {
          method: 'POST',
          body: newFile,
        });
        const filename = await response.text();
        setItem((previous) => ({
          ...previous,
          attributes: { ...previous.attributes, [attribute]: filename },
        }));
      } finally {
        setUploading(false);
      }
    } else if (!newFile) {
      // eslint-disable-next-line no-unused-vars
      const { [attribute]: removed, ...remainingAttributes } = item.attributes || {};
      setItem({ ...item, attributes: remainingAttributes });
    }
  });

  // نام، کدینگ (اجباری — requirement #4) و شناسه دستگاه باید پر شده باشند
  const validate = () =>
    Boolean(item) &&
    Boolean(item.name?.trim()) &&
    Boolean(item.uniqueId?.trim()) &&
    getCoding(item).trim().length > 0 &&
    !uploading;

  return (
    <EditItemView
      endpoint="devices"
      item={item}
      setItem={setItem}
      validate={validate}
      menu={<SettingsMenu />}
      breadcrumbs={['settingsTitle', 'sharedDevice']}
    >
      {item && (
        <>
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('sharedRequired')}</Typography>
              </>
            }
          >
            <TextField
              value={item.name || ''}
              onChange={(event) => setItem({ ...item, name: event.target.value })}
              label={t('sharedName')}
            />
            {/*
             * فیلد اجباری «کدینگ» بلافاصله پس از فیلد نام (requirement #4).
             * مقدار در attributes دستگاه (کدینگ=coding) ذخیره می‌شود؛ این فیلد
             * تنها نقطه ویرایش کدینگ است و در بخش «ویژگی‌ها» تکرار نمی‌شود تا
             * حذف یا بازنویسی تصادفی مقدار ممکن نشود (رفع باگ ذخیره‌نشدن).
             */}
            <TextField
              value={getCoding(item)}
              onChange={(event) => setItem((current) => setCoding(current, event.target.value))}
              label={t('deviceCoding')}
              required
            />
            <TextField
              value={item.uniqueId || ''}
              onChange={(event) => setItem({ ...item, uniqueId: event.target.value })}
              label={t('deviceIdentifier')}
              helperText={t('deviceIdentifierHelp')}
              disabled={Boolean(uniqueId)}
            />
          </SectionCard>
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('sharedExtra')}</Typography>
              </>
            }
          >
            <SelectField
              value={item.groupId}
              onChange={(event) => setItem({ ...item, groupId: Number(event.target.value) })}
              endpoint="api/groups"
              label={t('groupParent')}
            />
            <TextField
              value={item.phone || ''}
              onChange={(event) => setItem({ ...item, phone: event.target.value })}
              label={t('sharedPhone')}
            />
            <TextField
              value={item.model || ''}
              onChange={(event) => setItem({ ...item, model: event.target.value })}
              label={t('deviceModel')}
            />
            <TextField
              value={item.contact || ''}
              onChange={(event) => setItem({ ...item, contact: event.target.value })}
              label={t('deviceContact')}
            />
            <SelectField
              value={item.category || 'default'}
              onChange={(event) => setItem({ ...item, category: event.target.value })}
              data={deviceCategories
                .map((category) => ({
                  id: category,
                  name: t(`category${category.replace(/^\w/, (c) => c.toUpperCase())}`),
                }))
                .sort((a, b) => a.name.localeCompare(b.name))}
              label={t('deviceCategory')}
            />
            <SelectField
              value={item.calendarId}
              onChange={(event) => setItem({ ...item, calendarId: Number(event.target.value) })}
              endpoint="api/calendars"
              label={t('sharedCalendar')}
            />
            <JalaliDateTimeField
              label={t('userExpirationTime')}
              type="date"
              value={item.expirationTime || '2099-01-01'}
              onChange={(value) => {
                if (value) {
                  setItem({ ...item, expirationTime: value });
                }
              }}
              disabled={!manager}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={item.disabled}
                  onChange={(event) => setItem({ ...item, disabled: event.target.checked })}
                />
              }
              label={t('sharedDisabled')}
              disabled={!manager}
            />
            <Button variant="outlined" color="primary" onClick={() => setShowQr(true)}>
              {t('sharedQrCode')}
            </Button>
          </SectionCard>
          {item.id && (
            <SectionCard
              title={
                <>
                  <Typography variant="subtitle1">{t('attributeDeviceImage')}</Typography>
                </>
              }
            >
              <FileInput
                placeholder={t('attributeDeviceIcon')}
                value={item.attributes?.deviceIcon}
                disabled={uploading}
                onChange={(file) => handleFileInput(file, 'icon')}
                slotProps={{ htmlInput: { accept: 'image/png,image/jpeg,image/gif,image/webp' } }}
              />
              <FileInput
                placeholder={t('attributeDeviceImage')}
                value={item.attributes?.deviceImage}
                disabled={uploading}
                onChange={(file) => handleFileInput(file, 'image')}
                slotProps={{ htmlInput: { accept: 'image/*' } }}
              />
            </SectionCard>
          )}
          <EditAttributesCard
            attributes={item.attributes}
            setAttributes={(attributes) => setItem({ ...item, attributes })}
            definitions={{ ...commonDeviceAttributes, ...deviceAttributes }}
            /* کدینگ از کارت عمومی ویژگی‌ها حذف می‌شود تا تنها از فیلد اختصاصی مدیریت شود */
            excludeAttributes={['coding']}
          />
        </>
      )}
      <ServerQrCodeDialog open={showQr} onClose={() => setShowQr(false)} />
    </EditItemView>
  );
};

export default DevicePage;
