-- ข้อมูลตั้งต้น (สร้างจาก js/data.js) · รันหลัง migration
-- ตลาด 81 ตลาด · ประเภทการแทง 6 ประเภท · แพ็กเกจ 2 แบบ

insert into public.market_groups (id, title, sort) values
  ('th', 'กลุ่มหวยไทย', 0),
  ('st', 'กลุ่มหวยหุ้น', 1),
  ('vip', 'กลุ่มหวยVIP', 2),
  ('la', 'กลุ่มหวยลาว', 3),
  ('hn', 'กลุ่มหวยฮานอย', 4),
  ('fx', 'กลุ่มหวยต่างประเทศอื่น ๆ', 5)
on conflict (id) do update set title = excluded.title, sort = excluded.sort;

insert into public.bet_types (id, name, digits, min_amount, max_amount, active, sort) values
  ('3top', '3 ตัวบน', 3, 1, 10000, true, 0),
  ('3tod', '3 ตัวโต๊ด', 3, 1, 10000, true, 1),
  ('2top', '2 ตัวบน', 2, 1, 50000, true, 2),
  ('2bottom', '2 ตัวล่าง', 2, 1, 50000, true, 3),
  ('runTop', 'วิ่งบน', 1, 1, 100000, true, 4),
  ('runBottom', 'วิ่งล่าง', 1, 1, 100000, true, 5),
  ('3bottom', '3 ตัวล่าง', 3, 1, 10000, false, 99)  -- ยกเลิกแล้ว: เก็บไว้ให้บิลเก่าอ้างอิงได้
on conflict (id) do update set name = excluded.name, digits = excluded.digits, min_amount = excluded.min_amount, max_amount = excluded.max_amount, active = excluded.active, sort = excluded.sort;

insert into public.packages (id, name, sort) values
  ('R090', 'บาทละ 90 (มีส่วนลด)', 0),
  ('R095', 'บาทละ 95 (ไม่มีส่วนลด)', 1)
on conflict (id) do update set name = excluded.name, sort = excluded.sort;

insert into public.package_rates (package_id, bet_type_id, rate, discount_pct) values
  ('R090', '3top', 750, 13),
  ('R090', '3tod', 120, 15),
  ('R090', '2top', 90, 5),
  ('R090', '2bottom', 90, 5),
  ('R090', 'runTop', 3, 12),
  ('R090', 'runBottom', 4, 12),
  ('R095', '3top', 900, 0),
  ('R095', '3tod', 150, 0),
  ('R095', '2top', 95, 0),
  ('R095', '2bottom', 95, 0),
  ('R095', 'runTop', 3.2, 0),
  ('R095', 'runBottom', 4.2, 0)
on conflict (package_id, bet_type_id) do update set rate = excluded.rate, discount_pct = excluded.discount_pct;

insert into public.markets (id, group_id, name, short, flag, color1, color2, close_time, days, next_day, status, reopen_note, result_link, sort) values
  ('th', 'th', 'หวยรัฐบาลไทย', 'TH', 'th', '#1b3fae', '#4fb6ff', '15:20', '{0,1,2,3,4,5,6}', false, 'active', null, 'https://www.glo.or.th/mission/awarding/orderby-time', 0),
  ('gsb', 'th', 'หวยออมสิน', 'GSB', 'gsb', '#e0186e', '#f78ac9', '10:30', '{0,1,2,3,4,5,6}', false, 'active', null, 'https://www.gsb.or.th/personal/gsb-lottery-result', 1),
  ('baac', 'th', 'หวย ธกส', 'BA', 'baac', '#0f9a2a', '#6fe892', '10:30', '{}', false, 'paused', 'วันที่ 10 ธ.ค. เวลา 00:01', 'https://www.baac.or.th', 2),
  ('jp-am', 'st', 'หุ้นนิเคอิ เช้า', 'JP', 'jp', '#c40c0c', '#f5acac', '09:25', '{1,2,3,4,5}', false, 'active', null, 'https://indexes.nikkei.co.jp/en/nkave', 3),
  ('cn-am', 'st', 'หุ้นจีน เช้า', 'CN', 'cn', '#e5072e', '#ffc9cf', '10:25', '{1,2,3,4,5}', false, 'active', null, 'https://www.szse.cn/English/index.html', 4),
  ('hk-am', 'st', 'หุ้นฮั่งเส็ง เช้า', 'HK', 'hk', '#8f0000', '#e8b3b3', '10:55', '{1,2,3,4,5}', false, 'active', null, 'https://www.hsi.com.hk/eng', 5),
  ('tw', 'st', 'หุ้นไต้หวัน', 'TW', 'tw', '#2b2f83', '#979adf', '12:10', '{1,2,3,4,5}', false, 'active', null, 'https://mis.twse.com.tw/stock/index.jsp?lang=en_us', 6),
  ('kr', 'st', 'หุ้นเกาหลี', 'KR', 'kr', '#00358f', '#698dd5', '12:40', '{1,2,3,4,5}', false, 'active', null, 'https://eindex.krx.co.kr/main/main.jsp', 7),
  ('jp-pm', 'st', 'หุ้นนิเคอิ บ่าย', 'JP', 'jp', '#c40c0c', '#f5acac', '12:50', '{1,2,3,4,5}', false, 'active', null, 'https://indexes.nikkei.co.jp/en/nkave', 8),
  ('cn-pm', 'st', 'หุ้นจีน บ่าย', 'CN', 'cn', '#e5072e', '#ffc9cf', '13:45', '{1,2,3,4,5}', false, 'active', null, 'https://www.szse.cn/English/index.html', 9),
  ('hk-pm', 'st', 'หุ้นฮั่งเส็ง บ่าย', 'HK', 'hk', '#8f0000', '#e8b3b3', '14:55', '{1,2,3,4,5}', false, 'active', null, 'https://www.hsi.com.hk/eng', 10),
  ('sg', 'st', 'หุ้นสิงคโปร์', 'SG', 'sg', '#ef3340', '#ffb3b8', '15:55', '{1,2,3,4,5}', false, 'active', null, 'https://www.sgx.com/indices/products/sti', 11),
  ('th-pm', 'st', 'หุ้นไทย เย็น', 'SET', 'th', '#1b3fae', '#4fb6ff', '16:05', '{1,2,3,4,5}', false, 'active', null, 'https://www.set.or.th/th/market/index/set/overview', 12),
  ('in', 'st', 'หุ้นอินเดีย', 'IN', 'in', '#ff7a00', '#138808', '16:50', '{1,2,3,4,5}', false, 'active', null, 'https://www.bseindia.com/sensex/code/16/', 13),
  ('eg', 'st', 'หุ้นอียิปต์', 'EG', 'eg', '#ce1126', '#c09300', '17:50', '{1,2,3,4,5}', false, 'active', null, null, 14),
  ('ru', 'st', 'หุ้นรัสเซีย', 'RU', 'ru', '#0039a6', '#d52b1e', '22:05', '{1,2,3,4,5}', false, 'active', null, null, 15),
  ('uk', 'st', 'หุ้นอังกฤษ', 'UK', 'gb', '#012169', '#c8102e', '22:10', '{1,2,3,4,5}', false, 'active', null, null, 16),
  ('de', 'st', 'หุ้นเยอรมัน', 'DE', 'de', '#d9a800', '#dd0000', '22:10', '{1,2,3,4,5}', false, 'active', null, null, 17),
  ('dj', 'st', 'หุ้นดาวโจนส์', 'DJ', 'us', '#3c3b6e', '#b22234', '02:00', '{1,2,3,4,5}', true, 'active', null, null, 18),
  ('jp-am-v', 'vip', 'นิเคอิ เช้า VIP', 'JP', 'jp', '#c40c0c', '#f5acac', '09:00', '{0,1,2,3,4,5,6}', false, 'active', null, null, 19),
  ('cn-am-v', 'vip', 'จีน เช้า VIP', 'CN', 'cn', '#e5072e', '#ffc9cf', '09:55', '{0,1,2,3,4,5,6}', false, 'active', null, null, 20),
  ('hk-am-v', 'vip', 'ฮั่งเส็ง เช้า VIP', 'HK', 'hk', '#8f0000', '#e8b3b3', '10:30', '{0,1,2,3,4,5,6}', false, 'active', null, null, 21),
  ('tw-v', 'vip', 'ไต้หวัน VIP', 'TW', 'tw', '#2b2f83', '#979adf', '11:30', '{0,1,2,3,4,5,6}', false, 'active', null, null, 22),
  ('kr-v', 'vip', 'เกาหลี VIP', 'KR', 'kr', '#00358f', '#698dd5', '12:30', '{0,1,2,3,4,5,6}', false, 'active', null, null, 23),
  ('jp-pm-v', 'vip', 'นิเคอิ บ่าย VIP', 'JP', 'jp', '#c40c0c', '#f5acac', '13:20', '{0,1,2,3,4,5,6}', false, 'active', null, null, 24),
  ('cn-pm-v', 'vip', 'จีน บ่าย VIP', 'CN', 'cn', '#e5072e', '#ffc9cf', '14:15', '{0,1,2,3,4,5,6}', false, 'active', null, null, 25),
  ('hk-pm-v', 'vip', 'ฮั่งเส็ง บ่าย VIP', 'HK', 'hk', '#8f0000', '#e8b3b3', '15:20', '{0,1,2,3,4,5,6}', false, 'active', null, null, 26),
  ('sg-v', 'vip', 'สิงคโปร์ VIP', 'SG', 'sg', '#ef3340', '#ffb3b8', '17:00', '{0,1,2,3,4,5,6}', false, 'active', null, null, 27),
  ('uk-v', 'vip', 'อังกฤษ VIP', 'UK', 'gb', '#012169', '#c8102e', '21:45', '{0,1,2,3,4,5,6}', false, 'active', null, null, 28),
  ('de-v', 'vip', 'เยอรมัน VIP', 'DE', 'de', '#d9a800', '#dd0000', '22:45', '{0,1,2,3,4,5,6}', false, 'active', null, null, 29),
  ('ru-v', 'vip', 'รัสเซีย VIP', 'RU', 'ru', '#0039a6', '#d52b1e', '23:45', '{0,1,2,3,4,5,6}', false, 'active', null, null, 30),
  ('dj-v', 'vip', 'ดาวโจนส์ VIP', 'DJ', 'us', '#3c3b6e', '#b22234', '00:10', '{0,1,2,3,4,5,6}', true, 'active', null, null, 31),
  ('dj-star', 'vip', 'ดาวโจนส์ STAR', 'DJ', 'us', '#3c3b6e', '#b22234', '01:05', '{0,1,2,3,4,5,6}', true, 'active', null, null, 32),
  ('la-ex', 'la', 'ลาว Extra', 'LA', 'la', '#b4001a', '#2a4fbf', '08:25', '{0,1,2,3,4,5,6}', false, 'active', null, null, 33),
  ('la-tv', 'la', 'ลาว TV', 'LA', 'la', '#b4001a', '#2a4fbf', '10:25', '{0,1,2,3,4,5,6}', false, 'active', null, null, 34),
  ('la-intn', 'la', 'ลาวอินเตอร์ เที่ยง', 'LA', 'la', '#b4001a', '#2a4fbf', '12:20', '{0,1,2,3,4,5,6}', false, 'active', null, null, 35),
  ('la-hd', 'la', 'ลาว HD', 'LA', 'la', '#b4001a', '#2a4fbf', '13:40', '{0,1,2,3,4,5,6}', false, 'active', null, null, 36),
  ('la-star', 'la', 'ลาวสตาร์', 'LA', 'la', '#b4001a', '#2a4fbf', '15:40', '{0,1,2,3,4,5,6}', false, 'active', null, null, 37),
  ('la', 'la', 'หวยลาวพัฒนา', 'LA', 'la', '#b4001a', '#2a4fbf', '20:20', '{1,2,3,4,5}', false, 'active', null, null, 38),
  ('la-v', 'la', 'ลาวพัฒนา VIP', 'LA', 'la', '#b4001a', '#2a4fbf', '20:20', '{0,1,2,3,4,5,6}', false, 'active', null, null, 39),
  ('la-sk', 'la', 'ลาวสามัคคี', 'LA', 'la', '#b4001a', '#2a4fbf', '20:20', '{0,1,2,3,4,5,6}', false, 'active', null, null, 40),
  ('la-asean', 'la', 'ลาวอาเซียน', 'LA', 'la', '#b4001a', '#2a4fbf', '20:55', '{0,1,2,3,4,5,6}', false, 'active', null, null, 41),
  ('la-vip', 'la', 'ลาว VIP', 'LA', 'la', '#b4001a', '#2a4fbf', '21:20', '{0,1,2,3,4,5,6}', false, 'active', null, null, 42),
  ('la-sk-v', 'la', 'ลาวสามัคคี VIP', 'LA', 'la', '#b4001a', '#2a4fbf', '21:25', '{0,1,2,3,4,5,6}', false, 'active', null, null, 43),
  ('la-star-v', 'la', 'ลาวสตาร์ VIP', 'LA', 'la', '#b4001a', '#2a4fbf', '21:45', '{0,1,2,3,4,5,6}', false, 'active', null, null, 44),
  ('la-rc', 'la', 'ลาวกาชาด', 'LA', 'la', '#b4001a', '#2a4fbf', '23:25', '{0,1,2,3,4,5,6}', false, 'active', null, null, 45),
  ('la-vt', 'la', 'ลาวเวียงจันทร์', 'LA', 'la', '#b4001a', '#2a4fbf', '22:25', '{}', false, 'retired', null, null, 46),
  ('la-dao', 'la', 'ลาวดาว', 'LA', 'la', '#b4001a', '#2a4fbf', '23:25', '{}', false, 'retired', null, null, 47),
  ('la-sp', 'la', 'ลาวพิเศษ', 'LA', 'la', '#b4001a', '#2a4fbf', '11:50', '{}', false, 'retired', null, null, 48),
  ('la-pn', 'la', 'ลาวพาณิชย์', 'LA', 'la', '#b4001a', '#2a4fbf', '23:10', '{}', false, 'retired', null, null, 49),
  ('la-xk', 'la', 'ลาวเชียงขวาง', 'LA', 'la', '#b4001a', '#2a4fbf', '16:05', '{}', false, 'retired', null, null, 50),
  ('la-dsp', 'la', 'ลาวพัฒนาพิเศษ', 'LA', 'la', '#b4001a', '#2a4fbf', '21:20', '{}', false, 'retired', null, null, 51),
  ('la-lc', 'la', 'ลาวล้านช้าง', 'LA', 'la', '#b4001a', '#2a4fbf', '16:20', '{}', false, 'retired', null, null, 52),
  ('la-cps', 'la', 'ลาวจำปาสัก VIP', 'LA', 'la', '#b4001a', '#2a4fbf', '20:20', '{}', false, 'retired', null, null, 53),
  ('la-int', 'la', 'ลาวอินเตอร์', 'LA', 'la', '#b4001a', '#2a4fbf', '20:20', '{}', false, 'retired', null, null, 54),
  ('hn-asean', 'hn', 'ฮานอยอาเซียน', 'VN', 'vn', '#da251d', '#ffcf3f', '09:10', '{0,1,2,3,4,5,6}', false, 'active', null, null, 55),
  ('hn-hd', 'hn', 'ฮานอย HD', 'VN', 'vn', '#da251d', '#ffcf3f', '11:10', '{0,1,2,3,4,5,6}', false, 'active', null, null, 56),
  ('hn-star', 'hn', 'ฮานอยสตาร์', 'VN', 'vn', '#da251d', '#ffcf3f', '12:10', '{0,1,2,3,4,5,6}', false, 'active', null, null, 57),
  ('hn-tv', 'hn', 'ฮานอย TV', 'VN', 'vn', '#da251d', '#ffcf3f', '14:10', '{0,1,2,3,4,5,6}', false, 'active', null, null, 58),
  ('hn-rc', 'hn', 'ฮานอยกาชาด', 'VN', 'vn', '#da251d', '#ffcf3f', '16:10', '{0,1,2,3,4,5,6}', false, 'active', null, null, 59),
  ('hn-sp', 'hn', 'หวยฮานอย พิเศษ', 'HN', 'vn', '#da251d', '#ffcf3f', '17:05', '{0,1,2,3,4,5,6}', false, 'active', null, null, 60),
  ('hn-sk', 'hn', 'ฮานอยสามัคคี', 'VN', 'vn', '#da251d', '#ffcf3f', '17:10', '{0,1,2,3,4,5,6}', false, 'active', null, null, 61),
  ('hn', 'hn', 'หวยฮานอย', 'VN', 'vn', '#da251d', '#ffcf3f', '18:05', '{0,1,2,3,4,5,6}', false, 'active', null, null, 62),
  ('hn-vip', 'hn', 'หวยฮานอย VIP', 'VIP', 'vn', '#da251d', '#ffcf3f', '19:05', '{0,1,2,3,4,5,6}', false, 'active', null, null, 63),
  ('hn-dev', 'hn', 'ฮานอยพัฒนา', 'VN', 'vn', '#da251d', '#ffcf3f', '19:10', '{0,1,2,3,4,5,6}', false, 'active', null, null, 64),
  ('hn-night', 'hn', 'ฮานอยรอบดึก', 'VN', 'vn', '#da251d', '#ffcf3f', '22:10', '{0,1,2,3,4,5,6}', false, 'active', null, null, 65),
  ('hn-ex', 'hn', 'ฮานอย EXTRA', 'VN', 'vn', '#da251d', '#ffcf3f', '22:10', '{0,1,2,3,4,5,6}', false, 'active', null, null, 66),
  ('vn-sp', 'hn', 'หวยเวียดนาม พิเศษ', 'VN', 'vn', '#da251d', '#ffcf3f', '17:10', '{}', false, 'retired', null, null, 67),
  ('vn', 'hn', 'หวยเวียดนาม', 'VN', 'vn', '#da251d', '#ffcf3f', '18:00', '{}', false, 'retired', null, null, 68),
  ('vn-vip', 'hn', 'หวยเวียดนาม VIP', 'VN', 'vn', '#da251d', '#ffcf3f', '19:10', '{}', false, 'retired', null, null, 69),
  ('dn-sp', 'hn', 'ดานัง พิเศษ', 'VN', 'vn', '#da251d', '#ffcf3f', '17:10', '{}', false, 'retired', null, null, 70),
  ('dn', 'hn', 'หวยดานัง', 'VN', 'vn', '#da251d', '#ffcf3f', '18:10', '{}', false, 'retired', null, null, 71),
  ('dn-vip', 'hn', 'ดานัง VIP', 'VN', 'vn', '#da251d', '#ffcf3f', '19:10', '{}', false, 'retired', null, null, 72),
  ('hn-rc2', 'hn', 'ฮานอยกาชาดทดแทน', 'VN', 'vn', '#da251d', '#ffcf3f', '20:10', '{}', false, 'retired', null, null, 73),
  ('hn-svip', 'hn', 'ฮานอยซุปเปอร์ VIP', 'VN', 'vn', '#da251d', '#ffcf3f', '20:10', '{}', false, 'retired', null, null, 74),
  ('hn-vr', 'hn', 'หวยฮานอยวีอาร์', 'VN', 'vn', '#da251d', '#ffcf3f', '16:00', '{}', false, 'retired', null, null, 75),
  ('hn-cr', 'hn', 'หวยฮานอยเจริญ', 'VN', 'vn', '#da251d', '#ffcf3f', '17:00', '{}', false, 'retired', null, null, 76),
  ('hn-live', 'hn', 'หวยฮานอยสด', 'VN', 'vn', '#da251d', '#ffcf3f', '19:00', '{}', false, 'retired', null, null, 77),
  ('my', 'fx', 'หวยมาเลเซีย', 'MY', 'my', '#010066', '#cc0001', '18:10', '{0,3,6}', false, 'active', null, null, 78),
  ('my-pm', 'fx', 'มาเลเซีย บ่าย', 'MY', 'my', '#010066', '#cc0001', '15:15', '{}', false, 'retired', null, null, 79),
  ('id-v', 'fx', 'อินโด VIP', 'ID', 'id', '#ce1126', '#ffffff', '15:50', '{}', false, 'retired', null, null, 80)
on conflict (id) do update set group_id = excluded.group_id, name = excluded.name, short = excluded.short, flag = excluded.flag, color1 = excluded.color1, color2 = excluded.color2,
  close_time = excluded.close_time, days = excluded.days, next_day = excluded.next_day, status = excluded.status, reopen_note = excluded.reopen_note, result_link = excluded.result_link, sort = excluded.sort;

-- สร้างงวดของวันนี้และพรุ่งนี้
select public.generate_rounds(public.bkk_today());
select public.generate_rounds(public.bkk_today() + 1);
