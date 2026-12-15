const el = (id) => document.getElementById(id)
const norm = (t) =>
  t
    .normalize('NFD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
const title = (s) => s.charAt(0).toUpperCase() + s.slice(1)
let devices = [],
  send,
  show
const rooms = [
  'Phòng khách',
  'Phòng ngủ',
  'Phòng học',
  'Nhà bếp',
  'Phòng tắm',
  'Khu giặt',
  'Hành lang',
  'Sân vườn',
  'Cổng & gara',
  'Hệ thống',
]
const kinds = {
  light: ['Đèn bật/tắt', 'bulb'],
  dim: ['Đèn chỉnh sáng', 'bulb', 'Độ sáng', 1, 100, 10, 70, '%'],
  tv: ['Tivi', 'tv', 'Âm lượng', 0, 100, 5, 30, '%'],
  audio: ['Loa', 'audio', 'Âm lượng', 0, 100, 5, 40, '%'],
  fan: ['Quạt 3 mức', 'fan', 'Tốc độ', 1, 3, 1, 1, ''],
  ac: ['Điều hòa', 'ac', 'Nhiệt độ', 16, 30, 1, 26, '°C'],
  shade: ['Rèm cửa', 'shade'],
  power: ['Bật/tắt', 'power'],
  read: ['Chỉ xem', 'read'],
}
const icons = {
  tv: 'M3 4h18v13H3ZM8 21h8m-4-4v4',
  fan: 'M12 12C3 10 7 0 13 3Q16 4 12 12C18 4 26 14 19 18Q16 19 12 12C15 21 3 24 3 16Q3 12 12 12Z',
  audio: 'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14',
  power: 'M12 3v9M7 6a8 8 0 1 0 10 0',
  ac: 'M2 4h20v10H2ZM5 10h14M7 17v3m5-3v4m5-4v3',
  shade: 'M2 4h20M4 4v16h5l-2-6 4-10m9 0v16h-5l2-6-4-10',
  read: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
}

const areaList = () => [...new Set(devices.map((d) => d.room))]
const full = (d) => d.name + ' · ' + d.room
const actionWord = (d, on) => (d.kind === 'shade' ? (on ? 'mở' : 'đóng') : on ? 'bật' : 'tắt')
const info = (d) =>
  !d.enabled
    ? 'Vô hiệu hóa'
    : !d.online
      ? 'Ngoại tuyến'
      : d.stale
        ? 'Số đo cũ · ' + d.value
        : d.kind === 'read'
          ? d.value
          : (d.value ? 'Đang ' : 'Đã ') +
            actionWord(d, d.value) +
            (d.value && d.level != null
              ? ' · ' + (d.kind === 'fan' ? 'Mức ' : '') + d.level + kinds[d.kind][7]
              : '')
function add(parent, tag, cls, text) {
  const n = document.createElement(tag)
  n.className = cls
  if (text != null) n.textContent = text
  parent.append(n)
  return n
}
// Tọa độ theo mặt bằng 1200 × 875. Mỗi khu vực giữ hệ tọa độ riêng khi phóng to.
const plans = [
  [
    400,
    300,
    '1 / 1 / 2 / 5',
    [
      [222, 49],
      [341, 174],
      [273, 250],
      [60, 253],
      [140, 85],
      [355, 93],
      [39, 150],
      [353, 262],
      [107, 195],
      [214, 165],
      [270, 104],
      [330, 38],
      [188, 249],
    ],
  ],
  [
    400,
    275,
    '3 / 1 / 4 / 5',
    [
      [318, 43],
      [46, 119],
      [200, 160],
      [257, 96],
      [55, 193],
      [173, 43],
      [343, 194],
      [202, 236],
      [118, 163],
      [364, 92],
      [118, 91],
      [292, 225],
    ],
  ],
  [
    300,
    275,
    '3 / 5 / 4 / 8',
    [
      [244, 41],
      [49, 106],
      [199, 113],
      [123, 92],
      [244, 218],
      [42, 214],
      [165, 218],
      [258, 121],
      [101, 160],
    ],
  ],
  [
    500,
    300,
    '1 / 5 / 2 / 10',
    [
      [218, 110],
      [177, 200],
      [318, 107],
      [198, 40],
      [395, 41],
      [452, 109],
      [269, 40],
      [333, 40],
      [451, 183],
      [45, 105],
      [45, 169],
      [45, 241],
      [113, 104],
      [451, 251],
      [386, 207],
      [297, 243],
      [391, 118],
    ],
  ],
  [
    300,
    300,
    '1 / 10 / 2 / 13',
    [
      [139, 151],
      [47, 102],
      [236, 45],
      [240, 120],
      [45, 215],
      [135, 245],
      [236, 247],
    ],
  ],
  [
    300,
    385,
    '2 / 10 / 4 / 13',
    [
      [229, 54],
      [68, 147],
      [217, 147],
      [67, 302],
      [173, 241],
      [233, 328],
    ],
  ],
  [
    900,
    110,
    '2 / 1 / 3 / 10',
    [
      [200, 53],
      [786, 57],
      [647, 53],
      [304, 52],
      [541, 53],
      [425, 55],
    ],
  ],
  [
    700,
    190,
    '4 / 1 / 5 / 8',
    [
      [232, 54],
      [349, 123],
      [475, 51],
      [146, 115],
      [249, 134],
      [438, 136],
      [550, 104],
      [632, 60],
    ],
  ],
  [
    500,
    190,
    '4 / 8 / 5 / 13',
    [
      [188, 88],
      [334, 41],
      [53, 93],
      [52, 150],
      [302, 150],
      [154, 145],
      [445, 42],
      [447, 141],
    ],
  ],
  [
    200,
    275,
    '3 / 8 / 4 / 10',
    [
      [44, 78],
      [146, 78],
      [39, 150],
      [101, 150],
      [153, 213],
      [46, 231],
      [98, 223],
      [159, 143],
    ],
  ],
]
const rect = (x, y, w, h, color, r = 5) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" fill="' +
  color +
  '" rx="' +
  r +
  '"/>'
const dot = (x, y, r, c) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>'
const plant = (x, y, s = 1) =>
  '<use href="#plant" transform="translate(' + x + ' ' + y + ') scale(' + s + ')"/>'
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const counter = (x, y, w, h) => rect(x, y, w, h, '#997455') + rect(x + 3, y + 2, w - 6, h - 7, '#faf4e3')
const wheel = (x, y) => dot(x, y, 38, '#83969c') + dot(x, y, 32, '#e0e9e8') + dot(x, y, 26, '#506578')
const windowPane = (x, y, w) =>
  rect(x, y, w, 10, '#9dc9d3', 1) + rect(x + 5, y + 3, w - 10, 3, '#f6ffff', 0)
const rug = (x, y, w, h) =>
  rect(x, y, w, h, '#fff8ea', 12) + rect(x + 6, y + 6, w - 12, h - 12, 'url(#weave)', 10)
const desk =
  rect(20, 61, 260, 83, '#ae825b', 10) +
  rect(24, 65, 252, 72, '#deb27c') +
  rect(79, 73, 92, 32, '#334846') +
  rect(83, 76, 84, 24, '#7699ac') +
  rect(89, 112, 67, 15, '#eee') +
  rect(179, 72, 40, 61, '#48565d') +
  rect(23, 75, 37, 48, '#fff') +
  rect(101, 153, 76, 70, '#506e69', 24) +
  rect(104, 149, 70, 53, '#87aba2', 18) +
  rect(189, 178, 89, 77, '#a87954') +
  rect(204, 190, 60, 45, '#dee5e4') +
  rect(215, 184, 38, 23, 'white') +
  plant(43, 220, 0.9)
const kitchen =
  counter(15, 18, 471, 51) +
  counter(14, 61, 61, 218) +
  counter(410, 70, 75, 211) +
  rect(236, 23, 62, 40, '#394748') +
  many(4, (i) => dot(252 + (i % 2) * 27, 33 + Math.floor(i / 2) * 19, 8, '#bbc6c2')) +
  rect(411, 77, 75, 78, '#bac9c8') +
  rect(420, 163, 57, 40, '#495454') +
  rect(419, 225, 57, 36, '#c0cdcd') +
  many(3, (i) => dot(43, 106 + i * 67, 20, '#8d9b97')) +
  many(3, (i) => rect(125 + 65 * i, 142, 45, 112, '#6c9c8f', 13)) +
  rect(102, 160, 222, 77, '#d49e63', 30) +
  rect(107, 162, 212, 68, '#efc083', 30) +
  many(4, (i) => dot(148 + (i % 2) * 126, 178 + Math.floor(i / 2) * 36, 14, 'white')) +
  plant(211, 196, 0.53) +
  plant(365, 248, 0.83)
const bath =
  rect(171, 78, 107, 199, 'white', 39) +
  rect(181, 89, 87, 175, '#a5ced6', 36) +
  dot(224, 113, 8, '#d6e7e6') +
  counter(14, 62, 72, 92) +
  dot(49, 105, 26, '#abb9bc') +
  dot(49, 105, 21, 'white') +
  rect(17, 188, 47, 66, '#f5f9f7') +
  rect(33, 196, 62, 51, '#fff', 24) +
  rect(89, 91, 58, 115, '#69979a', 13) +
  plant(249, 37, 0.7)
const wash =
  counter(12, 75, 276, 132) +
  many(
    2,
    (i) =>
      rect(24 + i * 130, 84, 118, 110, '#ddd') +
      rect(29 + i * 130, 89, 108, 16, '#fff') +
      wheel(83 + 130 * i, 149),
  ) +
  rect(26, 248, 79, 98, '#bb916e', 16) +
  rect(33, 256, 65, 82, '#ece3c9', 9) +
  many(6, (i) => rect(128 + i * 22, 239, 5, 112, '#819b99')) +
  rect(133, 255, 44, 64, '#81aaa5') +
  rect(186, 255, 44, 79, '#e7ac82') +
  plant(244, 38, 0.7)
const hall =
  plant(55, 72, 0.7) +
  rect(126, 26, 543, 57, '#c07f5f', 7) +
  rect(133, 31, 529, 47, 'url(#weave)') +
  many(9, (i) => rect(702 + i * 19, 7, 17, 96, '#b7936c', 1)) +
  windowPane(440, 4, 138)
const garden =
  many(7, (i) => rect(311, i * 30 - 9, 76, 24, '#e2dac5')) +
  many(
    4,
    (i) =>
      rect(14 + i * 68, 67, 58, 95, '#866449', 10) + many(2, (j) => plant(42 + 68 * i, 90 + j * 47, 0.67)),
  ) +
  plant(437, 85, 1.3) +
  plant(504, 49, 1) +
  plant(533, 143, 0.9) +
  dot(627, 100, 62, '#567c76') +
  dot(627, 100, 56, '#9dcad1') +
  dot(627, 100, 33, '#5897a0')
const garage =
  rect(203, 9, 8, 174, 'white') +
  rect(401, 9, 8, 174, 'white') +
  rect(246, 19, 121, 148, '#8aa8ac', 33) +
  rect(255, 44, 103, 97, '#324952', 19) +
  rect(263, 68, 87, 53, '#dde8e9', 14) +
  rect(427, 100, 47, 71, '#456463') +
  many(8, (i) => rect(13 + i * 22, 127, 14, 48, '#7e9894')) +
  plant(54, 79, 0.8)
const utility =
  rect(13, 50, 174, 210, '#677874') +
  many(
    3,
    (i) =>
      rect(19, 59 + 67 * i, 162, 57, '#abbab6') +
      many(6, (j) => rect(24 + j * 26, 65 + 67 * i, 19, 42, '#efeee5', 2)),
  )
const art = [
  '<g transform="scale(1 .88)">' +
    `<rect x="61" y="88" rx="11" width="243" height="199" fill="url(#weave)" stroke="#fff9e9" stroke-width="7"/>
<rect x="75" y="99" rx="6" width="216" height="176" stroke="#ceab84" stroke-width="3" fill="none"/>
<g filter="url(#shadow)">
<rect x="28" y="109" width="94" height="191" rx="17" fill="#487765"/>
<g fill="url(#sofa)" stroke="#50816b" stroke-width="1.5">
<rect x="44" y="124" width="77" height="75" rx="12"/><rect x="44" y="199" width="77" height="75" rx="12"/>
<rect x="30" y="115" width="25" height="177" rx="10"/>
<rect x="29" y="106" width="96" height="24" rx="10"/><rect x="29" y="274" width="159" height="27" rx="10"/>
<rect x="57" y="224" width="131" height="51" rx="10"/>
</g>
<rect x="52" y="134" width="37" height="38" rx="7" fill="#fff3d7" transform="rotate(-16 70 154)"/>
<rect x="67" y="232" width="33" height="36" rx="7" fill="#ca714d" transform="rotate(15 80 250)"/>
<ellipse cx="211" cy="173" rx="45" ry="59" fill="#ae7547"/>
<ellipse cx="211" cy="168" rx="45" ry="59" fill="#e1ad73" stroke="#f3c891" stroke-width="3"/>
<rect x="196" y="171" width="25" height="32" rx="2" fill="#467664" transform="rotate(16 210 190)"/>
<rect x="202" y="175" width="22" height="29" rx="2" fill="#fff2d8" transform="rotate(-9 210 190)"/>
<use href="#plant" transform="translate(209 144) scale(.45)"/>
<rect x="336" y="99" width="43" height="157" rx="5" fill="#a8734e"/>
<rect x="342" y="103" width="34" height="149" rx="5" fill="#c78e5e"/>
<rect x="326" y="111" width="36" height="133" rx="5" fill="#1c333c" stroke="#48616a" stroke-width="4"/>
<text transform="translate(350 191) rotate(-90)" fill="white" font-family="Arial" font-size="20" font-weight="bold">TV</text>
<use href="#plant" transform="translate(343 52) scale(.99)"/>
<use href="#plant" transform="translate(348 294) scale(.77)"/>
<use href="#lamp" x="243" y="52"/>
</g>
<rect width="400" height="340" fill="#193454" opacity=".24"/>
<g id="light0"><rect width="400" height="340" fill="#ffecb5" opacity=".16"/><circle cx="243" cy="52" r="230" fill="url(#glow)"/><circle cx="243" cy="52" r="15" fill="#fffce1"/></g>
<g id="tvGlow" opacity="0"><path d="M223 74L330 114V240L223 278Z" fill="url(#blue)"/><rect x="329" y="114" width="30" height="127" rx="3" fill="#22aedb"/><text transform="translate(351 191) rotate(-90)" fill="white" font-size="20" font-weight="bold">TV</text></g>
<g transform="translate(278 252)"><use href="#fanBody"/><circle r="31" id="run4" fill="#7cdab6"/><g id="fan4" class="rotor"><use href="#blades"/></g></g>
` +
    '</g>',
  '<g transform="scale(1 .81) translate(-400 0)">' +
    `<rect x="497" y="92" width="242" height="206" rx="12" fill="url(#weave)" stroke="#f6eedc" stroke-width="7"/>
<g filter="url(#shadow)">
<rect x="557" y="74" width="213" height="197" rx="12" fill="#ac835d"/>
<rect x="551" y="78" width="207" height="187" rx="14" fill="#fff7e7"/>
<rect x="754" y="68" width="17" height="209" rx="7" fill="#c49b70"/>
<g stroke="#d5c6ae" fill="#fffdf4" stroke-width="2">
<rect x="689" y="91" width="53" height="77" rx="12" transform="rotate(5 712 128)"/>
<rect x="689" y="175" width="53" height="77" rx="12" transform="rotate(-4 712 211)"/>
</g>
<rect x="545" y="75" width="138" height="193" rx="11" fill="url(#duvet)"/>
<rect x="660" y="75" width="26" height="193" rx="8" fill="#dce8e8"/>
<path d="M557 89h91m-91 163h91" stroke="#c8e3e4" opacity=".6" stroke-width="2"/>
<rect x="563" y="72" width="43" height="199" fill="#ce8367" rx="6"/>
<path d="M570 75v193m28-193v193" stroke="#f3c2a4" stroke-width="3"/>
<rect x="684" y="16" width="72" height="47" rx="6" fill="#be8e62"/>
<use href="#lamp" x="718" y="39"/>
<rect x="684" y="281" width="72" height="42" rx="6" fill="#be8e62"/>
<use href="#plant" transform="translate(719 302) scale(.54)"/>
<rect x="418" y="109" width="51" height="120" rx="5" fill="#ad7d51"/>
<rect x="421" y="112" width="44" height="114" rx="4" fill="#d6ae83"/>
<rect x="426" y="159" width="34" height="49" rx="3" fill="#fffbec"/><path d="M430 168h25m-25 7h25m-25 7h25m-25 7h25" stroke="#c0baae" stroke-width="3"/>
<path d="M425 147l-2-30h20" stroke="#284253" stroke-width="5" fill="none"/>
<circle cx="446" cy="131" r="17" fill="#4d716e"/><circle cx="446" cy="131" r="11" fill="#faf3dd"/>
<use href="#plant" transform="translate(463 280) scale(1.13)"/>
</g>
<rect x="400" width="400" height="340" fill="#193454" opacity=".24"/>
<g id="light1" opacity="0"><rect x="400" width="400" height="340" fill="#ffecb5" opacity=".16"/><circle cx="718" cy="39" r="237" fill="url(#glow)"/><circle cx="718" cy="39" r="15" fill="#fffce1"/></g>
<g transform="translate(600 181)"><use href="#fanBody"/><circle r="31" id="run5" fill="#7cdab6"/><g id="fan5" class="rotor"><use href="#blades"/></g></g>
<g id="studyGlow"  opacity="0"><circle cx="446" cy="131" r="137" fill="url(#glow)"/><circle cx="446" cy="131" r="12" fill="#fffbca"/></g>
` +
    '</g>',
  rug(35, 87, 201, 162) + desk,
  kitchen,
  bath,
  wash,
  hall,
  garden,
  garage,
  utility,
]
function scene(i) {
  const [w, h] = plans[i]
  const bg = i === 7 ? 'url(#grass)' : i < 3 || i === 6 ? 'url(#wood)' : 'url(#tileFloor)'
  const door =
    i === 6 || i === 7 || i === 8
      ? ''
      : rect(w * 0.37, h - 6, 60, 6, '#d3b897', 0) +
        '<path d="M' +
        w * 0.37 +
        ' ' +
        (h - 5) +
        'v-52q52 0 52 52" fill="none" stroke="#805e36" opacity=".5" stroke-width="2"/>'
  return (
    '<svg class="scene" aria-hidden="true" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '" preserveAspectRatio="none">' +
    rect(0, 0, w, h, bg, 0) +
    '<g' +
    (i < 2 ? '' : ' filter="url(#shadow)"') +
    '>' +
    art[i] +
    '</g>' +
    door +
    '</svg>'
  )
}
const symbols = {
  thermometer: 'M9 14V6a3 3 0 0 1 6 0v8a5 5 0 1 1-6 0M12 11v7',
  plug: 'M8 3v6m8-6v6M5 9h14v3a7 7 0 0 1-14 0Zm7 10v3',
  screen: 'M3 4h18v13H3ZM7 21h10M12 17v4',
  lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  bell: 'M4 18h16l-2-4v-4a6 6 0 1 0-12 0v4ZM10 21h4',
  appliance: 'M4 3h16v18H4ZM5 8h14M8 5h1M16 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  fridge: 'M5 2h14v20H5ZM5 10h14M9 6v1m0 7v3',
  fire: 'M12 2Q4 11 5 15a7 7 0 1 0 14 0q0-3-2-6l-3 3Z',
  steam: 'M4 10h16v9H4ZM2 13h2m16 0h2M7 6V3m5 3V3m5 3V3',
  fan: icons.fan,
  robot: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9 9h6v4H9Z',
  energy: 'M13 2L4 14h7l-1 8 10-13h-8Z',
  wifi: 'M2 8q10-9 20 0M5 12q7-7 14 0M8 16q4-4 8 0m-4 4h.1',
  camera: 'M2 6h13v12H2ZM15 10l7-4v12l-7-4Z',
  gate: 'M3 21V8l9-6 9 6v13M6 21V10h12v11M6 14h12M6 18h12',
}
function markerIcon(d) {
  const name = norm(d.name)
  const key =
    [
      [/nhiet do|nong lanh/, 'thermometer'],
      [/do am|nuoc|tuoi|mua|bom/, 'water'],
      [/o cam/, 'plug'],
      [/may tinh|man hinh/, 'screen'],
      [/khoa cua/, 'lock'],
      [/chuong cua/, 'bell'],
      [/may giat|may say|rua bat/, 'appliance'],
      [/tu lanh/, 'fridge'],
      [/gas|khoi|chay/, 'fire'],
      [/bep tu|noi |lo |am sieu|ca phe/, 'steam'],
      [/robot/, 'robot'],
      [/dien|pin |sac xe/, 'energy'],
      [/wi-fi|trung tam/, 'wifi'],
      [/camera/, 'camera'],
      [/cua cuon|cong tu dong/, 'gate'],
    ].find(([re]) => re.test(name))?.[1] || kinds[d.kind][1]
  return (
    '<svg aria-hidden="true" class="ico">' +
    (['bulb', 'water'].includes(key)
      ? '<use href="#' + key + '"/>'
      : '<path d="' + (symbols[key] || icons[key]) + '"/>') +
    '</svg>'
  )
}
let selected = null
function dismiss() {
  selected = null
  el('inspector').hidden = true
  el('tip').hidden = true
  document.querySelector('.pin.selected')?.classList.remove('selected')
}
function hint(btn) {
  const tip = el('tip'),
    pos = btn.getBoundingClientRect()
  tip.textContent = btn.getAttribute('aria-label')
  tip.hidden = false
  tip.style.left =
    Math.max(5, Math.min(innerWidth - tip.offsetWidth - 5, pos.left + (pos.width - tip.offsetWidth) / 2)) +
    'px'
  tip.style.top = (pos.top > tip.offsetHeight + 10 ? pos.top - tip.offsetHeight - 7 : pos.bottom + 6) + 'px'
}
function pin(parent, d, x, y) {
  if (x != null && (d.slot == null || d.slot > 3) && ['light', 'dim'].includes(d.kind)) {
    const light = add(parent, 'div', 'lit')
    light.id = 'aura' + d.id
    light.style.setProperty('--x', x + '%')
    light.style.setProperty('--y', y + '%')
  }
  const btn = add(parent, 'button', 'pin' + (d.kind === 'read' ? ' sensor' : ''))
  btn.id = 'pin' + d.id
  btn.innerHTML = markerIcon(d)
  if (x == null) btn.append(document.createTextNode(d.name))
  else {
    btn.style.setProperty('--x', x + '%')
    btn.style.setProperty('--y', y + '%')
    btn.style.setProperty('--frac', y / 100)
  }
  btn.onpointerenter = (e) => {
    if (e.pointerType === 'mouse') hint(btn)
  }
  btn.onfocus = () => {
    if (btn.matches(':focus-visible')) hint(btn)
  }
  btn.onblur = btn.onpointerleave = () => {
    el('tip').hidden = true
  }
  btn.onclick = () => {
    dismiss()
    selected = d
    btn.classList.add('selected')
    el('inspector').classList.toggle('top', btn.getBoundingClientRect().top > innerHeight * 0.55)
    if (d.allowed && d.kind !== 'read' && !d.busy && !el('previewOnly').checked)
      send(d, !d.value, 'ok', 'Sơ đồ')
    else updateInspector()
  }
}
function buildMap() {
  dismiss()
  const floor = el('floorplan')
  floor.replaceChildren()
  document.querySelectorAll('.zoneExtras').forEach((n) => n.remove())
  for (const [i, [w, h, place, points]] of plans.entries()) {
    const zone = add(floor, 'div', 'zone z' + i)
    zone.dataset.room = rooms[i]
    zone.style.setProperty('--place', place)
    zone.style.setProperty('--ratio', w + '/' + h)
    zone.innerHTML = scene(i)
    const heading = add(zone, 'button', 'zoneName', rooms[i])
    heading.onclick = () => {
      show('room:' + rooms[i])
      el('heading').scrollIntoView({ block: 'start' })
    }
    slots
      .map((room, slot) => ({ room, slot }))
      .filter((p) => p.room === rooms[i])
      .forEach(({ slot }, index) => {
        const d = devices.find((row) => row.slot === slot && row.room === rooms[i])
        if (!d) return
        const [x, y] = points[index]
        pin(zone, d, (x * 100) / w, (y * 100) / h)
      })
  }
  for (const room of areaList()) {
    const extras = devices.filter((d) => slots[d.slot] !== d.room && d.room === room)
    if (!extras.length) continue
    const row = add(el('mapView'), 'div', 'zoneExtras')
    row.dataset.room = room
    add(row, 'button', '', room + ' ↗').onclick = () => show('room:' + room)
    extras.forEach((d) => pin(row, d))
  }
}
function displayMap(focus) {
  dismiss()
  const zoom = focus.startsWith('room:')
  el('mapView').hidden = focus === 'all'
  el('floorplan').hidden = zoom && !rooms.includes(focus.slice(5))
  el('floorplan').classList.toggle('focused', zoom)
  el('overview').hidden = !zoom
  for (const zone of document.querySelectorAll('.zone,.zoneExtras')) {
    zone.hidden = zoom && zone.dataset.room !== focus.slice(5)
    const name = zone.querySelector('.zoneName')
    if (name) name.disabled = zoom
  }
}
function updateInspector() {
  if (!selected) return
  const d = selected,
    read = d.kind === 'read'
  el('inspector').hidden = false
  el('deviceTitle').textContent = full(d)
  el('deviceStatus').textContent =
    (read ? 'Chỉ xem · ' : '') + info(d) + (d.busy ? ' · Chờ xác nhận' : d.outcome ? ' · ' + d.outcome : '')
  el('mapPower').hidden = read || !d.allowed
  el('mapPower').disabled = d.busy
  el('mapPower').textContent = title(actionWord(d, !d.value))
  const [, , label, min, max, , , unit] = kinds[d.kind]
  el('adjust').hidden = !label || !d.allowed
  if (label) {
    const input = el('setting')
    input.min = min
    input.max = max
    input.value = d.level
    input.disabled = d.busy || !d.value
    el('parameter').textContent = label + ' ' + d.level + unit
    el('less').disabled = d.busy || !d.value || d.level <= min
    el('more').disabled = d.busy || !d.value || d.level >= max
  }
}
function mapLevel(n) {
  const d = selected
  if (!d || d.busy) return
  const [, , , min, max] = kinds[d.kind]
  send(d, true, 'ok', 'Sơ đồ', Math.max(min, Math.min(max, n)))
}
el('setting').oninput = (e) => {
  el('parameter').textContent = kinds[selected.kind][2] + ' ' + e.target.value + kinds[selected.kind][7]
}
el('setting').onchange = (e) => mapLevel(Number(e.target.value))
el('less').onclick = () => mapLevel(selected.level - kinds[selected.kind][5])
el('more').onclick = () => mapLevel(selected.level + kinds[selected.kind][5])
el('mapPower').onclick = () => send(selected, !selected.value, 'ok', 'Sơ đồ')
el('hideInfo').onclick = dismiss
el('overview').onclick = () => {
  show('quick')
  el('heading').scrollIntoView({ block: 'start' })
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') dismiss()
})
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.pin,#inspector')) dismiss()
})
window.addEventListener(
  'scroll',
  () => {
    el('tip').hidden = true
  },
  { passive: true },
)
function paintPin(d) {
  const btn = el('pin' + d.id)
  if (!btn) return
  const on = d.kind !== 'read' && d.value
  if (d.kind !== 'read') btn.setAttribute('aria-pressed', String(on))
  btn.classList.toggle('active', on)
  btn.classList.toggle('pending', d.busy)
  btn.style.opacity = d.online ? '1' : '.55'
  btn.setAttribute(
    'aria-label',
    full(d) + ' · ' + info(d) + (d.busy ? ' · Chờ xác nhận' : d.kind === 'read' ? ' · Chỉ xem' : ''),
  )
  const aura = el('aura' + d.id)
  if (aura) aura.style.opacity = on ? (d.level || 100) / 100 : 0
}

const slots = [
  'Phòng khách',
  'Phòng ngủ',
  'Phòng khách',
  'Phòng ngủ',
  'Phòng khách',
  'Phòng ngủ',
  'Phòng khách',
  'Phòng khách',
  'Phòng khách',
  'Phòng khách',
  'Phòng khách',
  'Phòng khách',
  'Phòng khách',
  'Phòng khách',
  'Phòng khách',
  'Phòng khách',
  'Phòng ngủ',
  'Phòng ngủ',
  'Phòng ngủ',
  'Phòng ngủ',
  'Phòng ngủ',
  'Phòng ngủ',
  'Phòng ngủ',
  'Phòng ngủ',
  'Phòng ngủ',
  'Phòng học',
  'Phòng học',
  'Phòng học',
  'Phòng học',
  'Phòng học',
  'Phòng học',
  'Phòng học',
  'Phòng học',
  'Phòng học',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Nhà bếp',
  'Phòng tắm',
  'Phòng tắm',
  'Phòng tắm',
  'Phòng tắm',
  'Phòng tắm',
  'Phòng tắm',
  'Phòng tắm',
  'Khu giặt',
  'Khu giặt',
  'Khu giặt',
  'Khu giặt',
  'Khu giặt',
  'Khu giặt',
  'Hành lang',
  'Hành lang',
  'Hành lang',
  'Hành lang',
  'Hành lang',
  'Hành lang',
  'Sân vườn',
  'Sân vườn',
  'Sân vườn',
  'Sân vườn',
  'Sân vườn',
  'Sân vườn',
  'Sân vườn',
  'Sân vườn',
  'Cổng & gara',
  'Cổng & gara',
  'Cổng & gara',
  'Cổng & gara',
  'Cổng & gara',
  'Cổng & gara',
  'Cổng & gara',
  'Cổng & gara',
  'Hệ thống',
  'Hệ thống',
  'Hệ thống',
  'Hệ thống',
  'Hệ thống',
  'Hệ thống',
  'Hệ thống',
  'Hệ thống',
]
export function sync(list, room, control, navigate) {
  const signature = (rows) => JSON.stringify(rows.map((d) => [d.id, d.name, d.room]))
  const rebuild = !el('floorplan').childElementCount || signature(list) !== signature(devices)
  devices = list
  send = control
  show = navigate
  if (rebuild) buildMap()
  if (rebuild || el('floorplan').dataset.current !== room) {
    displayMap(room)
    el('floorplan').dataset.current = room
  }
  if (selected) selected = devices.find((d) => d.id === selected.id)
  updateInspector()
  el('heading').textContent = room.startsWith('room:') ? room.slice(5) : 'Sơ đồ nhà'
  el('total').textContent = devices.length + ' mục'
  devices.forEach(paintPin)
  const at = (n) => devices.find((d) => d.slot === n)
  for (const [i, key] of ['light0', 'light1', 'tvGlow', 'studyGlow'].entries()) {
    const d = at(i)
    el(key).setAttribute('opacity', d?.value ? (i === 3 ? 0.18 + 0.0082 * d.level : 1) : 0)
  }
  for (const i of [4, 5]) {
    const d = at(i)
    el('run' + i).setAttribute('opacity', Number(Boolean(d?.value)))
    el('fan' + i).style.animationDuration = 2 / (d?.level || 1) + 's'
    el('fan' + i).style.animationPlayState = d?.value ? 'running' : 'paused'
  }
}
export { dismiss, kinds, plans, rooms, slots }
