/** เอฟเฟกต์ฝั่งหน้าจอล้วน ๆ (ไม่ใช้ตัวสุ่มของเอนจินเกม จึงไม่กระทบ replay/เซฟ/ผลเกม) */
export const THUNDER_CHANCE = 0.15;
export const WIND_CHANCE = 0.1;
/** ลูกค้าแต่ละคนที่เดินเข้าร้านมีโอกาส 15% ที่จะมีฟ้าแลบและฟ้าร้อง (สุ่มครั้งเดียว ฟ้าแลบกับเสียงมาพร้อมกันเสมอ) */
export const rollThunder = (r: number = Math.random()): boolean => r < THUNDER_CHANCE;
/** และมีโอกาส 10% ที่จะได้ยินเสียงลมพัด (สุ่มแยกจากฟ้าร้อง) */
export const rollWind = (r: number = Math.random()): boolean => r < WIND_CHANCE;
export const rollWeather = (rand: () => number = Math.random) => ({ thunder: rollThunder(rand()), wind: rollWind(rand()) });
