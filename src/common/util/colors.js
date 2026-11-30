// Turbo Colormap
export const turboPolynomials = {
  r: [0.13572138, 4.6153926, -42.66032258, 132.13108234, -152.94239396, 59.28637943],
  g: [0.09140261, 2.19418839, 4.84296658, -14.18503333, 4.27729857, 2.82956604],
  b: [0.1066733, 12.64194608, -60.58204836, 110.36276771, -89.90310912, 27.34824973],
};

const interpolateChannel = (normalizedValue, coeffs) => {
  let result = 0;
  for (let i = 0; i < coeffs.length; i += 1) {
    result += coeffs[i] * normalizedValue ** i;
  }
  return Math.max(0, Math.min(1, result));
};

export const interpolateTurbo = (value) => {
  const normalizedValue = Math.max(0, Math.min(1, value));
  return [
    Math.round(255 * interpolateChannel(normalizedValue, turboPolynomials.r)),
    Math.round(255 * interpolateChannel(normalizedValue, turboPolynomials.g)),
    Math.round(255 * interpolateChannel(normalizedValue, turboPolynomials.b)),
  ];
};

/*
 * رنگ‌آمیزی بر اساس سرعت. اگر همه سرعت‌ها یکسان باشند (maxSpeed === minSpeed)
 * یا هیچ موقعیتی وجود نداشته باشد (min/max برابر ±Infinity)، تقسیم به NaN
 * می‌رسید و رشته `rgb(NaN, NaN, NaN)` ساخته می‌شد که MapLibre آن را رد
 * می‌کند و کل لایه مسیر نمایش داده نمی‌شد. در این حالت‌ها مقدار خنثی (وسط
 * طیف) استفاده می‌شود.
 */
const getSpeedColor = (speed, minSpeed, maxSpeed) => {
  const range = maxSpeed - minSpeed;
  let normalizedSpeed = 0.5;
  const numericSpeed = Number(speed);
  if (Number.isFinite(range) && range > 0 && Number.isFinite(numericSpeed)) {
    normalizedSpeed = (numericSpeed - minSpeed) / range;
  }

  const [r, g, b] = interpolateTurbo(normalizedSpeed);

  return `rgb(${r}, ${g}, ${b})`;
};

export default getSpeedColor;
