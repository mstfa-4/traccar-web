#!/usr/bin/env node
/*
 * ساخت تصاویر اسپرایت نقشه (ofm.png و ofm@2x.png) مطابق فرادادهٔ public/sprites/ofm.json
 *
 * پیش‌زمینه: در بستهٔ تحویل‌شده فقط فایل‌های JSON اسپرایت موجود بودند و خودِ تصاویر
 * PNG غایب بودند؛ در نتیجه هیچ آیکنی روی نقشه (هم سبک آفلاین و هم سبک liberty) رندر
 * نمی‌شد. این اسکریپت تصاویر را از آیکن‌های متریال (@material-symbols/svg-600) با
 * نگاشت نام‌ها می‌سازد و برای نام‌های بدون معادل، نشانگر عمومی ترسیم می‌کند.
 *
 * خروجی در public/sprites/ofm.png و public/sprites/ofm@2x.png نوشته می‌شود.
 */
const fs = require('fs');
const path = require('path');

// مسیر ریشهٔ اپ از جای اسکریپت استخراج می‌شود تا اسکریپت مستقل از محل کلون کار کند
const WEB = path.join(__dirname, '..');
const SPRITE_DIR = path.join(WEB, 'public', 'sprites');
const SYMBOLS = path.join(WEB, 'node_modules', '@material-symbols', 'svg-600', 'outlined');

const ICON_COLOR = '#43506b'; // خاکستری-آبی تیره؛ خوانا روی زمینه روشن نقشه

// نگاشت نام آیکن‌های اسپرایت (maki/ofm) به نام نماد متریال؛ اولین نام موجود استفاده می‌شود
const ICON_MAP = {
  aerialway: ['cable_car', 'tram'],
  airfield: ['flight_takeoff', 'flight'],
  airport: ['flight', 'connecting_airports'],
  alcohol_shop: ['liquor', 'wine_bar', 'local_bar'],
  american_football: ['sports_football'],
  amusement_park: ['attractions', 'festival'],
  aquarium: ['water', 'pool'],
  arrow: ['navigation', 'near_me'],
  art_gallery: ['palette', 'brush'],
  attraction: ['star', 'tour'],
  bakery: ['bakery_dining', 'cake'],
  bank: ['account_balance'],
  bar: ['local_bar'],
  baseball: ['sports_baseball'],
  basketball: ['sports_basketball'],
  beer: ['sports_bar', 'local_bar'],
  bicycle: ['pedal_bike', 'directions_bike'],
  bicycle_rental: ['pedal_bike', 'directions_bike'],
  building: ['domain', 'apartment'],
  bus: ['directions_bus'],
  butcher: ['kebab_dining', 'restaurant'],
  cafe: ['local_cafe', 'coffee'],
  campsite: ['camping', 'holiday_village'],
  car: ['directions_car'],
  castle: ['castle', 'fort'],
  cemetery: ['grass', 'church'],
  cinema: ['movie', 'local_movies'],
  circle: ['radio_button_unchecked', 'circle'],
  circle_11_black: ['radio_button_checked', 'circle'],
  circle_stroked: ['trip_origin', 'adjust'],
  clothing_store: ['checkroom', 'dry_cleaning'],
  college: ['school'],
  commercial: ['storefront', 'domain'],
  cricket: ['sports_cricket'],
  cross: ['health_and_safety', 'add'],
  dam: ['water_full', 'water'],
  danger: ['warning'],
  default_1: ['radio_button_checked', 'circle'],
  default_2: ['radio_button_checked', 'circle'],
  default_3: ['radio_button_checked', 'circle'],
  default_4: ['radio_button_checked', 'circle'],
  default_5: ['radio_button_checked', 'circle'],
  default_6: ['radio_button_checked', 'circle'],
  dentist: ['dentistry', 'medical_services'],
  doctors: ['medical_services', 'local_hospital'],
  dog_park: ['pets'],
  dot_9: ['circle'],
  dot_10: ['circle'],
  drinking_water: ['water_drop', 'local_drink'],
  embassy: ['account_balance', 'public'],
  entrance: ['login', 'door_front'],
  fast_food: ['fastfood', 'lunch_dining'],
  ferry: ['directions_boat', 'sailing'],
  fire_station: ['local_fire_department', 'fire_truck'],
  florist: ['local_florist', 'grass'],
  fuel: ['local_gas_station', 'gas_meter'],
  furniture: ['chair', 'weekend'],
  garden: ['grass', 'local_florist'],
  gift: ['redeem', 'card_giftcard'],
  golf: ['sports_golf'],
  grocery: ['storefront', 'shopping_basket'],
  hairdresser: ['content_cut', 'face'],
  harbor: ['anchor'],
  heart: ['favorite'],
  heliport: ['connecting_airports', 'flight'],
  hospital: ['local_hospital', 'medical_services'],
  ice_cream: ['icecream'],
  industry: ['factory'],
  information: ['info'],
  laundry: ['local_laundry_service'],
  library: ['local_library'],
  lighthouse: ['lightbulb', 'tower'],
  lodging: ['hotel', 'bed'],
  marker: ['place', 'location_on'],
  monument: ['history_edu', 'tour'],
  mountain: ['terrain', 'landscape'],
  museum: ['museum'],
  music: ['music_note'],
  oneway: ['arrow_forward', 'trending_flat'],
  park: ['park', 'grass'],
  parking: ['local_parking'],
  parking_garage: ['local_parking', 'garage_home'],
  pedestrian_polygon: ['directions_walk'],
  pharmacy: ['local_pharmacy', 'medication'],
  picnic_site: ['outdoor_grill', 'table_restaurant'],
  pitch: ['sports_soccer', 'stadium'],
  place_of_worship: ['mosque', 'worship', 'church'],
  playground: ['playground', 'toys'],
  police: ['local_police'],
  post: ['local_post_office'],
  prison: ['gavel', 'security'],
  rail_light: ['tram', 'directions_railway'],
  railway: ['directions_railway', 'train'],
  railway_light: ['tram', 'directions_railway'],
  railway_metro: ['directions_subway'],
  ranger_station: ['forest', 'security'],
  religious_christian: ['church'],
  religious_jewish: ['synagogue'],
  religious_muslim: ['mosque'],
  restaurant: ['restaurant'],
  roadblock: ['block', 'do_not_disturb_on'],
  rocket: ['rocket_launch'],
  school: ['school'],
  shelter: ['umbrella', 'roofing'],
  shop: ['storefront', 'store'],
  skiing: ['downhill_skiing', 'ac_unit'],
  soccer: ['sports_soccer'],
  square: ['crop_square', 'square'],
  square_stroked: ['select', 'check_box_outline_blank'],
  stadium: ['stadium'],
  star: ['star'],
  star_stroked: ['star_rate', 'star'],
  dot_11: ['circle'],
  wetland_bg_11: ['water', 'grass'],
  suitcase: ['luggage', 'work'],
  sushi: ['set_meal', 'restaurant'],
  swimming: ['pool'],
  telephone: ['call'],
  tennis: ['sports_tennis'],
  theatre: ['theater_comedy', 'theaters'],
  toilets: ['wc'],
  town_hall: ['account_balance', 'location_city'],
  triangle: ['change_history', 'details'],
  triangle_stroked: ['details'],
  veterinary: ['pets', 'medical_services'],
  volcano: ['volcano', 'landscape'],
  warehouse: ['warehouse'],
  waste_basket: ['delete', 'recycling'],
  water: ['water_drop', 'water'],
  wetland: ['water', 'grass'],
  wheelchair: ['accessible'],
  zoo: ['pets', 'cruelty_free'],
};

// نمادهای مسیر/سپر جاده‌ای — به‌صورت شکل ساده ترسیم می‌شوند نه آیکن متریال
const SHIELD_NAMES = new Set([
  'road_1', 'road_2', 'road_3', 'road_4', 'road_5', 'road_6',
  'us-highway_1', 'us-highway_2', 'us-highway_3',
  'us-interstate_1', 'us-interstate_2', 'us-interstate_3',
  'us-state_1', 'us-state_2', 'us-state_3', 'us-state_4', 'us-state_5', 'us-state_6',
]);

async function main() {
  const sharp = (await import('sharp')).default;

  const readMeta = (name) => JSON.parse(fs.readFileSync(path.join(SPRITE_DIR, name), 'utf8'));

  async function renderMaterialIcon(materialNames, width, height) {
    for (const name of materialNames || []) {
      const file = path.join(SYMBOLS, `${name}.svg`);
      if (fs.existsSync(file)) {
        let svg = fs.readFileSync(file, 'utf8');
        // رنگ‌آمیزی: fill های موجود به رنگ هدف تغییر می‌کنند
        svg = svg.replace(/fill="#[0-9a-fA-F]{3,8}"/g, `fill="${ICON_COLOR}"`);
        svg = svg.replace(/fill="(?:black|currentColor)"/g, `fill="${ICON_COLOR}"`);
        if (!svg.includes('fill=')) {
          svg = svg.replace('<svg ', `<svg fill="${ICON_COLOR}" `);
        }
        const scale = 5; // رندر با کیفیت بالا و سپس کوچک‌سازی
        const big = await sharp(Buffer.from(svg)).resize(width * scale, height * scale, { fit: 'contain' }).png().toBuffer();
        return await sharp(big).resize(width, height, { fit: 'contain' }).png().toBuffer();
      }
    }
    return null;
  }

  function tintedRect(width, height, color) {
    return sharp({
      create: {
        width,
        height,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    }).composite([{
      input: Buffer.from(`<svg width="${width}" height="${height}"><rect x="${Math.max(1, width * 0.12)}" y="${Math.max(1, height * 0.12)}" width="${width - 2 * Math.max(1, width * 0.12)}" height="${height - 2 * Math.max(1, height * 0.12)}" rx="${Math.max(1, width / 6)}" fill="${color}" fill-opacity="0.85"/></svg>`),
    }]).png().toBuffer();
  }

  async function buildSheet(metaFile, outFile) {
    const meta = readMeta(metaFile);
    const sheetW = Math.max(...Object.values(meta).map((e) => e.x + e.width));
    const sheetH = Math.max(...Object.values(meta).map((e) => e.y + e.height));

    const composites = [];
    const missing = [];
    for (const [name, box] of Object.entries(meta)) {
      const w = box.width;
      const h = box.height;
      let buf = null;
      if (SHIELD_NAMES.has(name)) {
        // سپر جاده‌ای: لوزی/مربع کوچک تیره
        const color = '#5a5f6a';
        const svg = `<svg width="${w}" height="${h}"><rect x="${w * 0.14}" y="${h * 0.1}" width="${w * 0.72}" height="${h * 0.8}" rx="${w / 5}" fill="${color}" fill-opacity="0.75"/></svg>`;
        buf = await sharp(Buffer.from(svg)).png().toBuffer();
      } else {
        const baseName = name.endsWith('_11') ? name.slice(0, -3) : name;
        const candidates = ICON_MAP[baseName] || (ICON_MAP[name] || []);
        buf = await renderMaterialIcon(candidates, w, h);
        if (!buf) {
          // نشانگر عمومی: نقطه توپر با هاله
          const r = Math.min(w, h) * 0.32;
          const cx = w / 2;
          const cy = h / 2;
          const svg = `<svg width="${w}" height="${h}"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${ICON_COLOR}" stroke="#ffffff" stroke-width="${Math.max(1, w * 0.08)}" fill-opacity="0.9"/></svg>`;
          buf = await sharp(Buffer.from(svg)).png().toBuffer();
          missing.push(name);
        }
      }
      composites.push({ input: buf, left: box.x, top: box.y });
    }

    await sharp({
      create: { width: sheetW, height: sheetH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    }).composite(composites).png().toFile(path.join(SPRITE_DIR, outFile));

    console.log(`${outFile}: ${Object.keys(meta).length} آیکن در ${sheetW}x${sheetH}`);
    if (missing.length) {
      console.log('  نشانگر عمومی برای:', missing.join(', '));
    }
  }

  await buildSheet('ofm.json', 'ofm.png');
  await buildSheet('ofm@2x.json', 'ofm@2x.png');
}

main().catch((e) => { console.error(e); process.exit(1); });
