import { Box } from '@mui/material';
import useSettingsStyles from '../common/useSettingsStyles';

/*
 * شبکه‌ی واکنش‌گرا برای کارت‌های دارای فیلد (requirement #2).
 *
 * به‌جای چیدمان ستونیِ تک‌ستونه، کارت‌ها در شبکه‌ای چندستونه و هم‌عرض با کل
 * container قرار می‌گیرند تا ساختار صفحه، شبیه یک فرم وب مدرن و حرفه‌ای شود:
 *  - هر کارت حداقل 400px عرض می‌گیرد و در عرض‌های بزرگ‌تر به‌صورت خودکار
 *    دو، سه یا چند کارت در یک ردیف می‌نشینند.
 *  - عناصر غیرکارت (نوار دکمه‌ها، دیالوگ‌ها...) تمام عرض شبکه را اشغال
 *    می‌کنند تا چیدمان حفظ شود.
 */
const CardsGrid = ({ children, className }) => {
  const { classes, cx } = useSettingsStyles();
  return <Box className={cx(classes.cardsGrid, className)}>{children}</Box>;
};

export default CardsGrid;
