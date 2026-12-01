// ข้อมูลตั้งต้นของระบบ (ตลาด / ประเภทการแทง)
// ภายหลังจะย้ายไปเก็บในตาราง markets, bet_types ของ Supabase
window.LOTTO_DATA = {
  GROUPS: [
    { id: 'th',  title: 'กลุ่มหวยไทย' },
    { id: 'st',  title: 'กลุ่มหวยหุ้น' },
    { id: 'vip', title: 'กลุ่มหวยVIP' },
    { id: 'la',  title: 'กลุ่มหวยลาว' },
    { id: 'hn',  title: 'กลุ่มหวยฮานอย' },
    { id: 'fx',  title: 'กลุ่มหวยต่างประเทศอื่น ๆ' }
  ],

  // days: วันที่เปิด (0=อาทิตย์ ... 6=เสาร์), close: เวลาปิดรับ (เวลาไทย)
  // reopen: ถ้ามี แปลว่าตลาดปิดชั่วคราว · next: 1 = ปิดรับหลังเที่ยงคืน (ของงวดวันก่อน) · stop: 1 = งดให้บริการ
  MARKETS: [
    { id: 'th', g: 'th', flag: 'th', n: 'หวยรัฐบาลไทย', ab: 'TH', c: ['#1b3fae', '#4fb6ff'], close: '15:20', days: [0,1,2,3,4,5,6], link: 'https://www.glo.or.th/mission/awarding/orderby-time' },
    { id: 'gsb', g: 'th', flag: 'gsb', n: 'หวยออมสิน', ab: 'GSB', c: ['#e0186e', '#f78ac9'], close: '10:30', days: [0,1,2,3,4,5,6], link: 'https://www.gsb.or.th/personal/gsb-lottery-result' },
    { id: 'baac', g: 'th', flag: 'baac', n: 'หวย ธกส', ab: 'BA', c: ['#0f9a2a', '#6fe892'], close: '10:30', days: [], reopen: 'วันที่ 10 ธ.ค. เวลา 00:01', link: 'https://www.baac.or.th' },
    { id: 'jp-am', g: 'st', flag: 'jp', n: 'หุ้นนิเคอิ เช้า', ab: 'JP', c: ['#c40c0c', '#f5acac'], close: '09:25', days: [1,2,3,4,5], link: 'https://indexes.nikkei.co.jp/en/nkave' },
    { id: 'cn-am', g: 'st', flag: 'cn', n: 'หุ้นจีน เช้า', ab: 'CN', c: ['#e5072e', '#ffc9cf'], close: '10:25', days: [1,2,3,4,5], link: 'https://www.szse.cn/English/index.html' },
    { id: 'hk-am', g: 'st', flag: 'hk', n: 'หุ้นฮั่งเส็ง เช้า', ab: 'HK', c: ['#8f0000', '#e8b3b3'], close: '10:55', days: [1,2,3,4,5], link: 'https://www.hsi.com.hk/eng' },
    { id: 'tw', g: 'st', flag: 'tw', n: 'หุ้นไต้หวัน', ab: 'TW', c: ['#2b2f83', '#979adf'], close: '12:10', days: [1,2,3,4,5], link: 'https://mis.twse.com.tw/stock/index.jsp?lang=en_us' },
    { id: 'kr', g: 'st', flag: 'kr', n: 'หุ้นเกาหลี', ab: 'KR', c: ['#00358f', '#698dd5'], close: '12:40', days: [1,2,3,4,5], link: 'https://eindex.krx.co.kr/main/main.jsp' },
    { id: 'jp-pm', g: 'st', flag: 'jp', n: 'หุ้นนิเคอิ บ่าย', ab: 'JP', c: ['#c40c0c', '#f5acac'], close: '12:50', days: [1,2,3,4,5], link: 'https://indexes.nikkei.co.jp/en/nkave' },
    { id: 'cn-pm', g: 'st', flag: 'cn', n: 'หุ้นจีน บ่าย', ab: 'CN', c: ['#e5072e', '#ffc9cf'], close: '13:45', days: [1,2,3,4,5], link: 'https://www.szse.cn/English/index.html' },
    { id: 'hk-pm', g: 'st', flag: 'hk', n: 'หุ้นฮั่งเส็ง บ่าย', ab: 'HK', c: ['#8f0000', '#e8b3b3'], close: '14:55', days: [1,2,3,4,5], link: 'https://www.hsi.com.hk/eng' },
    { id: 'sg', g: 'st', flag: 'sg', n: 'หุ้นสิงคโปร์', ab: 'SG', c: ['#ef3340', '#ffb3b8'], close: '15:55', days: [1,2,3,4,5], link: 'https://www.sgx.com/indices/products/sti' },
    { id: 'th-pm', g: 'st', flag: 'th', n: 'หุ้นไทย เย็น', ab: 'SET', c: ['#1b3fae', '#4fb6ff'], close: '16:05', days: [1,2,3,4,5], link: 'https://www.set.or.th/th/market/index/set/overview' },
    { id: 'in', g: 'st', flag: 'in', n: 'หุ้นอินเดีย', ab: 'IN', c: ['#ff7a00', '#138808'], close: '16:50', days: [1,2,3,4,5], link: 'https://www.bseindia.com/sensex/code/16/' },
    { id: 'eg', g: 'st', flag: 'eg', n: 'หุ้นอียิปต์', ab: 'EG', c: ['#ce1126', '#c09300'], close: '17:50', days: [1,2,3,4,5] },
    { id: 'ru', g: 'st', flag: 'ru', n: 'หุ้นรัสเซีย', ab: 'RU', c: ['#0039a6', '#d52b1e'], close: '22:05', days: [1,2,3,4,5] },
    { id: 'uk', g: 'st', flag: 'gb', n: 'หุ้นอังกฤษ', ab: 'UK', c: ['#012169', '#c8102e'], close: '22:10', days: [1,2,3,4,5] },
    { id: 'de', g: 'st', flag: 'de', n: 'หุ้นเยอรมัน', ab: 'DE', c: ['#d9a800', '#dd0000'], close: '22:10', days: [1,2,3,4,5] },
    { id: 'dj', g: 'st', flag: 'us', n: 'หุ้นดาวโจนส์', ab: 'DJ', c: ['#3c3b6e', '#b22234'], close: '02:00', days: [1,2,3,4,5], next: 1 },
    { id: 'jp-am-v', g: 'vip', flag: 'jp', n: 'นิเคอิ เช้า VIP', ab: 'JP', c: ['#c40c0c', '#f5acac'], close: '09:00', days: [0,1,2,3,4,5,6] },
    { id: 'cn-am-v', g: 'vip', flag: 'cn', n: 'จีน เช้า VIP', ab: 'CN', c: ['#e5072e', '#ffc9cf'], close: '09:55', days: [0,1,2,3,4,5,6] },
    { id: 'hk-am-v', g: 'vip', flag: 'hk', n: 'ฮั่งเส็ง เช้า VIP', ab: 'HK', c: ['#8f0000', '#e8b3b3'], close: '10:30', days: [0,1,2,3,4,5,6] },
    { id: 'tw-v', g: 'vip', flag: 'tw', n: 'ไต้หวัน VIP', ab: 'TW', c: ['#2b2f83', '#979adf'], close: '11:30', days: [0,1,2,3,4,5,6] },
    { id: 'kr-v', g: 'vip', flag: 'kr', n: 'เกาหลี VIP', ab: 'KR', c: ['#00358f', '#698dd5'], close: '12:30', days: [0,1,2,3,4,5,6] },
    { id: 'jp-pm-v', g: 'vip', flag: 'jp', n: 'นิเคอิ บ่าย VIP', ab: 'JP', c: ['#c40c0c', '#f5acac'], close: '13:20', days: [0,1,2,3,4,5,6] },
    { id: 'cn-pm-v', g: 'vip', flag: 'cn', n: 'จีน บ่าย VIP', ab: 'CN', c: ['#e5072e', '#ffc9cf'], close: '14:15', days: [0,1,2,3,4,5,6] },
    { id: 'hk-pm-v', g: 'vip', flag: 'hk', n: 'ฮั่งเส็ง บ่าย VIP', ab: 'HK', c: ['#8f0000', '#e8b3b3'], close: '15:20', days: [0,1,2,3,4,5,6] },
    { id: 'sg-v', g: 'vip', flag: 'sg', n: 'สิงคโปร์ VIP', ab: 'SG', c: ['#ef3340', '#ffb3b8'], close: '17:00', days: [0,1,2,3,4,5,6] },
    { id: 'uk-v', g: 'vip', flag: 'gb', n: 'อังกฤษ VIP', ab: 'UK', c: ['#012169', '#c8102e'], close: '21:45', days: [0,1,2,3,4,5,6] },
    { id: 'de-v', g: 'vip', flag: 'de', n: 'เยอรมัน VIP', ab: 'DE', c: ['#d9a800', '#dd0000'], close: '22:45', days: [0,1,2,3,4,5,6] },
    { id: 'ru-v', g: 'vip', flag: 'ru', n: 'รัสเซีย VIP', ab: 'RU', c: ['#0039a6', '#d52b1e'], close: '23:45', days: [0,1,2,3,4,5,6] },
    { id: 'dj-v', g: 'vip', flag: 'us', n: 'ดาวโจนส์ VIP', ab: 'DJ', c: ['#3c3b6e', '#b22234'], close: '00:10', days: [0,1,2,3,4,5,6], next: 1 },
    { id: 'dj-star', g: 'vip', flag: 'us', n: 'ดาวโจนส์ STAR', ab: 'DJ', c: ['#3c3b6e', '#b22234'], close: '01:05', days: [0,1,2,3,4,5,6], next: 1 },
    { id: 'la-ex', g: 'la', flag: 'la', n: 'ลาว Extra', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '08:25', days: [0,1,2,3,4,5,6] },
    { id: 'la-tv', g: 'la', flag: 'la', n: 'ลาว TV', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '10:25', days: [0,1,2,3,4,5,6] },
    { id: 'la-intn', g: 'la', flag: 'la', n: 'ลาวอินเตอร์ เที่ยง', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '12:20', days: [0,1,2,3,4,5,6] },
    { id: 'la-hd', g: 'la', flag: 'la', n: 'ลาว HD', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '13:40', days: [0,1,2,3,4,5,6] },
    { id: 'la-star', g: 'la', flag: 'la', n: 'ลาวสตาร์', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '15:40', days: [0,1,2,3,4,5,6] },
    { id: 'la', g: 'la', flag: 'la', n: 'หวยลาวพัฒนา', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '20:20', days: [1,2,3,4,5] },
    { id: 'la-v', g: 'la', flag: 'la', n: 'ลาวพัฒนา VIP', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '20:20', days: [0,1,2,3,4,5,6] },
    { id: 'la-sk', g: 'la', flag: 'la', n: 'ลาวสามัคคี', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '20:20', days: [0,1,2,3,4,5,6] },
    { id: 'la-asean', g: 'la', flag: 'la', n: 'ลาวอาเซียน', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '20:55', days: [0,1,2,3,4,5,6] },
    { id: 'la-vip', g: 'la', flag: 'la', n: 'ลาว VIP', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '21:20', days: [0,1,2,3,4,5,6] },
    { id: 'la-sk-v', g: 'la', flag: 'la', n: 'ลาวสามัคคี VIP', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '21:25', days: [0,1,2,3,4,5,6] },
    { id: 'la-star-v', g: 'la', flag: 'la', n: 'ลาวสตาร์ VIP', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '21:45', days: [0,1,2,3,4,5,6] },
    { id: 'la-rc', g: 'la', flag: 'la', n: 'ลาวกาชาด', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '23:25', days: [0,1,2,3,4,5,6] },
    { id: 'la-vt', g: 'la', flag: 'la', n: 'ลาวเวียงจันทร์', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '22:25', days: [], stop: 1 },
    { id: 'la-dao', g: 'la', flag: 'la', n: 'ลาวดาว', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '23:25', days: [], stop: 1 },
    { id: 'la-sp', g: 'la', flag: 'la', n: 'ลาวพิเศษ', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '11:50', days: [], stop: 1 },
    { id: 'la-pn', g: 'la', flag: 'la', n: 'ลาวพาณิชย์', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '23:10', days: [], stop: 1 },
    { id: 'la-xk', g: 'la', flag: 'la', n: 'ลาวเชียงขวาง', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '16:05', days: [], stop: 1 },
    { id: 'la-dsp', g: 'la', flag: 'la', n: 'ลาวพัฒนาพิเศษ', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '21:20', days: [], stop: 1 },
    { id: 'la-lc', g: 'la', flag: 'la', n: 'ลาวล้านช้าง', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '16:20', days: [], stop: 1 },
    { id: 'la-cps', g: 'la', flag: 'la', n: 'ลาวจำปาสัก VIP', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '20:20', days: [], stop: 1 },
    { id: 'la-int', g: 'la', flag: 'la', n: 'ลาวอินเตอร์', ab: 'LA', c: ['#b4001a', '#2a4fbf'], close: '20:20', days: [], stop: 1 },
    { id: 'hn-asean', g: 'hn', flag: 'vn', n: 'ฮานอยอาเซียน', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '09:10', days: [0,1,2,3,4,5,6] },
    { id: 'hn-hd', g: 'hn', flag: 'vn', n: 'ฮานอย HD', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '11:10', days: [0,1,2,3,4,5,6] },
    { id: 'hn-star', g: 'hn', flag: 'vn', n: 'ฮานอยสตาร์', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '12:10', days: [0,1,2,3,4,5,6] },
    { id: 'hn-tv', g: 'hn', flag: 'vn', n: 'ฮานอย TV', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '14:10', days: [0,1,2,3,4,5,6] },
    { id: 'hn-rc', g: 'hn', flag: 'vn', n: 'ฮานอยกาชาด', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '16:10', days: [0,1,2,3,4,5,6] },
    { id: 'hn-sp', g: 'hn', flag: 'vn', n: 'หวยฮานอย พิเศษ', ab: 'HN', c: ['#da251d', '#ffcf3f'], close: '17:05', days: [0,1,2,3,4,5,6] },
    { id: 'hn-sk', g: 'hn', flag: 'vn', n: 'ฮานอยสามัคคี', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '17:10', days: [0,1,2,3,4,5,6] },
    { id: 'hn', g: 'hn', flag: 'vn', n: 'หวยฮานอย', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '18:05', days: [0,1,2,3,4,5,6] },
    { id: 'hn-vip', g: 'hn', flag: 'vn', n: 'หวยฮานอย VIP', ab: 'VIP', c: ['#da251d', '#ffcf3f'], close: '19:05', days: [0,1,2,3,4,5,6] },
    { id: 'hn-dev', g: 'hn', flag: 'vn', n: 'ฮานอยพัฒนา', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '19:10', days: [0,1,2,3,4,5,6] },
    { id: 'hn-night', g: 'hn', flag: 'vn', n: 'ฮานอยรอบดึก', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '22:10', days: [0,1,2,3,4,5,6] },
    { id: 'hn-ex', g: 'hn', flag: 'vn', n: 'ฮานอย EXTRA', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '22:10', days: [0,1,2,3,4,5,6] },
    { id: 'vn-sp', g: 'hn', flag: 'vn', n: 'หวยเวียดนาม พิเศษ', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '17:10', days: [], stop: 1 },
    { id: 'vn', g: 'hn', flag: 'vn', n: 'หวยเวียดนาม', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '18:00', days: [], stop: 1 },
    { id: 'vn-vip', g: 'hn', flag: 'vn', n: 'หวยเวียดนาม VIP', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '19:10', days: [], stop: 1 },
    { id: 'dn-sp', g: 'hn', flag: 'vn', n: 'ดานัง พิเศษ', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '17:10', days: [], stop: 1 },
    { id: 'dn', g: 'hn', flag: 'vn', n: 'หวยดานัง', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '18:10', days: [], stop: 1 },
    { id: 'dn-vip', g: 'hn', flag: 'vn', n: 'ดานัง VIP', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '19:10', days: [], stop: 1 },
    { id: 'hn-rc2', g: 'hn', flag: 'vn', n: 'ฮานอยกาชาดทดแทน', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '20:10', days: [], stop: 1 },
    { id: 'hn-svip', g: 'hn', flag: 'vn', n: 'ฮานอยซุปเปอร์ VIP', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '20:10', days: [], stop: 1 },
    { id: 'hn-vr', g: 'hn', flag: 'vn', n: 'หวยฮานอยวีอาร์', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '16:00', days: [], stop: 1 },
    { id: 'hn-cr', g: 'hn', flag: 'vn', n: 'หวยฮานอยเจริญ', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '17:00', days: [], stop: 1 },
    { id: 'hn-live', g: 'hn', flag: 'vn', n: 'หวยฮานอยสด', ab: 'VN', c: ['#da251d', '#ffcf3f'], close: '19:00', days: [], stop: 1 },
    { id: 'my', g: 'fx', flag: 'my', n: 'หวยมาเลเซีย', ab: 'MY', c: ['#010066', '#cc0001'], close: '18:10', days: [0,3,6] },
    { id: 'my-pm', g: 'fx', flag: 'my', n: 'มาเลเซีย บ่าย', ab: 'MY', c: ['#010066', '#cc0001'], close: '15:15', days: [], stop: 1 },
    { id: 'id-v', g: 'fx', flag: 'id', n: 'อินโด VIP', ab: 'ID', c: ['#ce1126', '#ffffff'], close: '15:50', days: [], stop: 1 }
  ],

  // digits: จำนวนหลัก, min/max: ยอดต่อเลข (บาท)
  BET_TYPES: [
    { id: '3top',      name: '3 ตัวบน',  digits: 3, min: 1, max: 10000 },
    { id: '3tod',      name: '3 ตัวโต๊ด', digits: 3, min: 1, max: 10000 },
    { id: '2top',      name: '2 ตัวบน',  digits: 2, min: 1, max: 50000 },
    { id: '2bottom',   name: '2 ตัวล่าง', digits: 2, min: 1, max: 50000 },
    { id: 'runTop',    name: 'วิ่งบน',    digits: 1, min: 1, max: 100000 },
    { id: 'runBottom', name: 'วิ่งล่าง',   digits: 1, min: 1, max: 100000 }
  ],

  // แพ็กเกจอัตราจ่าย: [บาทละ, ส่วนลด %]
  PACKAGES: [
    { id: 'R090', name: 'บาทละ 90 (มีส่วนลด)', rates: {
      '3top': [750, 13], '3tod': [120, 15], '2top': [90, 5], '2bottom': [90, 5], runTop: [3, 12], runBottom: [4, 12] } },
    { id: 'R095', name: 'บาทละ 95 (ไม่มีส่วนลด)', rates: {
      '3top': [900, 0], '3tod': [150, 0], '2top': [95, 0], '2bottom': [95, 0], runTop: [3.2, 0], runBottom: [4.2, 0] } }
  ],

  // ผลออกหลังปิดรับกี่นาที (ในระบบจำลอง)
  RESULT_DELAY_MIN: 30
};
