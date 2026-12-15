import { readFileSync as read, writeFileSync as write, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
const path = 'evaluation/results/'
const data = (f) => JSON.parse(read(path + f, 'utf8'))
const lines = (f) =>
  read(path + f, 'utf8')
    .trim()
    .split('\n')
    .map(JSON.parse)
const pct = (x, n) =>
  x.length ? x.slice().sort((a, b) => a - b)[Math.ceil((x.length * n) / 100) - 1] : null
const average = (items) => items.reduce((a, b) => a + b, 0) / items.length
const num = (n) => Number(n.toFixed(2)).toLocaleString('vi-VN')
const label = {
  read: 'Truy vấn',
  direct: 'Lệnh rõ',
  variant: 'Cách nói khác',
  clarify: 'Thiếu thông tin',
  context: 'Nhiều lượt',
  deny: 'Phủ định, sai quyền hoặc ngoài phạm vi',
}
const base = lines('rq1-test-rules-1.jsonl')
const ai = [1, 2, 3]
  .map((i) => 'rq1-test-model-' + i + '.jsonl')
  .filter((f) => existsSync(path + f))
  .map(lines)
  .filter((r) => r.length === 120)
const score = (a) => a.filter((r) => r.correct).length
const overall = (a) => num((score(a) * 100) / a.length) + '%'
const modelStatus = ai.length
  ? 'Mô hình cục bộ có ' +
    ai.length +
    ' lượt hoàn chỉnh. Tỷ lệ đúng từng lượt là ' +
    ai.map(overall).join(', ') +
    '.'
  : 'Chưa có lượt đo hoàn chỉnh với mô hình thật.'
const resultRows = Object.keys(label).map((g) => {
  const filter = (a) => a.filter((r) => r.group === g)
  return [
    label[g],
    score(filter(base)) + '/20',
    ai.length ? ai.map((a) => score(filter(a)) + '/20').join(', ') : '—',
  ]
})
const rq2 = data('rq2.json')
const rq3 = existsSync(path + 'rq3-full/summary.json') ? data('rq3-full/summary.json') : []
const summary = data('rq2-summary.json')
const extra = rq2.filter((x) => x.group === 'NORMAL').map((x) => x.additionalMs)
const bench = rq3.map((r) => {
  const usage = read(path + 'rq3-full/' + r.n + 'x' + r.round + '-resources.csv', 'utf8')
    .trim()
    .split('\n')
    .slice(1)
    .map((t) => t.split(','))
  return [
    r.n,
    r.round,
    r.saved + '/' + r.sent,
    r.confirmed + '/' + r.commands,
    r.p50,
    r.p95,
    num(average(usage.map((row) => parseFloat(row[1])))) + '%',
    num(Math.max(...usage.map((row) => parseFloat(row[2])))),
  ]
})
const byLoad = [10, 50, 100].map((n) => {
  const trials = rq3.filter((r) => r.n === n),
    sum = (k) => trials.reduce((a, r) => a + r[k], 0)
  return [
    n,
    trials.length + '/3',
    sum('saved') + '/' + sum('sent'),
    sum('confirmed') + '/' + sum('commands'),
    trials.map((r) => r.p95).join(', ') || '—',
  ]
})
const table = (cols, rows) =>
  [cols, cols.map(() => '---'), ...rows].map((row) => '| ' + row.join(' | ') + ' |').join('\n')
const hash = (x) => createHash('sha256').update(read(x)).digest('hex')
const stats = (a) => [
  overall(a),
  a.filter((r) => r.actual.includes('API_ERROR')).length,
  a.filter((r) => r.actual.some((v, i) => /^[+−]/.test(v) && ['!', '?'].includes(r.expected[i]))).length,
  num(
    pct(
      a.map((r) => r.durationMs),
      50,
    ),
  ),
  num(
    pct(
      a.map((r) => r.durationMs),
      95,
    ),
  ),
]
// Rebuild the measured charts from raw logs; 3 runs of the same cases are not new test cases.
const measuredMean = ai.length ? average(ai.map(x => score(x)*100/x.length)) : null
const gap = measuredMean == null ? null : measuredMean-score(base)*100/base.length
const compare = measuredMean == null ? 'Đang chờ đủ dữ liệu mô hình.' :
  'Tỷ lệ đúng trung bình của mô hình đạt '+num(measuredMean)+'%. Chênh lệch so với bộ luật là '+(gap>0?'+':'')+num(gap)+' điểm phần trăm. Tỷ lệ thấp nhất và cao nhất theo lượt là '+num(Math.min(...ai.map(a=>score(a)*100/a.length)))+'% và '+num(Math.max(...ai.map(a=>score(a)*100/a.length)))+'%. Ba lần lặp dùng cùng 120 tình huống, không tạo thêm tình huống độc lập.'
const chart = (title,subtitle,items,series,maximum,suffix) => {
  const colors=['#176348','#b45123','#365b9c']
  const lines = 28*series.length+19, height=152+lines*items.length
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="'+height+'" viewBox="0 0 1040 '+height+'" font-family="Segoe UI,Arial,sans-serif" fill="#1e3530">'+
    '<rect width="1040" height="'+height+'" fill="#fafbf8"/><text x="24" y="40" font-size="26" font-weight="bold">'+title+'</text><text x="24" y="70" font-size="17">'+subtitle+'</text>'+
    series.map((name,i)=>'<rect x="'+(24+i*230)+'" y="88" width="16" height="16" fill="'+colors[i]+'"/><text x="'+(50+i*230)+'" y="102" font-size="16">'+name+'</text>').join('')+
    items.map(([name,values],i)=>'<text x="24" y="'+(143+lines*i)+'" font-size="17">'+name+'</text>'+values.map((v,j)=>{
       const y=126+lines*i+j*28,w=620*v/maximum
       return '<rect x="280" y="'+y+'" width="'+w+'" height="19" rx="3" fill="'+colors[j]+'"/><text x="'+(290+w)+'" y="'+(y+16)+'" font-size="16">'+num(v)+suffix+'</text>'
    }).join('')).join('')+'</svg>'
}
const groups=Object.keys(label).map((g,i)=>{
  const rate=a=>score(a.filter(x=>x.group===g))*5
  return [i===5?'Phủ định và từ chối':label[g],ai.length?[rate(base),average(ai.map(rate))]:[rate(base)]]
})
write(path+'rq1.svg',chart('Độ chính xác theo nhóm câu','20 tình huống mỗi nhóm. Tính đúng khi khớp tất cả lượt.',groups,ai.length?['Bộ luật','Mô hình cục bộ']:['Bộ luật'],100,'%'))
write(path+'rq3.svg',chart('Độ trễ p95 của lệnh','Từ thời điểm backend tiếp nhận tới ACK hợp lệ. Không tính thời gian xử lý ngôn ngữ.',[10,50,100].map(n=>[n+' thiết bị',rq3.filter(x=>x.n===n).map(x=>x.p95)]),['Lần 1','Lần 2','Lần 3'],Math.max(500,...rq3.map(r=>r.p95)),' ms'))

const report = `# SmartNest AI

## Xây dựng và đánh giá trợ lý tiếng Việt điều khiển nhà thông minh bằng Spring AI và MQTT có xác nhận trạng thái thiết bị

| Sinh viên | MSSV | Lớp | Khoa | Giảng viên hướng dẫn |
|---|---|---|---|---|
| | | | | |

Báo cáo kỹ thuật · 15/12/2026 · Bản phần mềm và thực nghiệm mô phỏng

## Tóm tắt

Hệ thống nhận câu lệnh tiếng Việt hoặc thao tác trên sơ đồ, kiểm tra quyền theo nhà và ghi nhận kết quả từ thiết bị. Bộ luật hiểu đúng ${score(base)} trong 120 tình huống. Trong 100 lệnh mô phỏng có chủ đích gây lỗi, chính sách đợi ACK xác nhận đúng ${summary.B.TRUE} lệnh, không ghi nhận lần báo thành công sai và để lại ${summary.unknown} lệnh chưa xác định. Thử tải đã ghi nhận ${rq3.length}/9 lượt đủ thời lượng. Kết quả mô phỏng chưa cho phép kết luận thiết bị vật lý đã thực sự hoạt động.

**Abstract.** SmartNest connects Vietnamese instructions and manual controls to a permission-checked MQTT command service. Rule-based interpretation matched the full expected interaction in ${score(base)} of 120 cases. In a controlled 100-command fault experiment, device acknowledgements yielded ${summary.B.TRUE} confirmed successes, ${summary.B.FALSE} false successes and ${summary.unknown} unresolved commands. These results describe the simulator and do not certify physical actuation.

## 1. Bài toán và phạm vi

Biết đèn đang sáng chưa đủ để quy kết thay đổi cho một lệnh cụ thể. Người khác có thể vừa bật đèn hoặc ACK có thể bị mất. SmartNest lưu hai thông tin riêng. Trạng thái thiết bị trả lời câu hỏi người dùng đang quan tâm lúc này. Nhật ký cho biết lệnh nào đã nhận được bằng chứng xác nhận trong hạn.

Ba câu hỏi nghiên cứu xem xét độ chính xác khi hiểu lệnh, chi phí chờ phản hồi và hành vi khi số thiết bị tăng. Nhà A có 10 khu vực và 94 mục, gồm 47 mục cho phép điều khiển và 47 mục chỉ xem. Nhà B có một đèn để thử cách ly quyền. Số thiết bị ảo trong phép đo tải được tạo riêng.

## 2. Cơ sở và công trình liên quan

Xem [bảng đối chiếu ba hệ thống và sáu nguồn học thuật](studies.md). Phần ngôn ngữ phân biệt ý định, đích và tham số. Phần truyền tin tách xác nhận của broker với kết quả firmware. Báo cáo dùng cùng mã lệnh để nối giao diện, dữ liệu và log. Đóng góp phần mềm nằm ở cách phối hợp các bước, kịch bản lỗi có thể chạy lại, giao diện quan sát và bộ câu kiểm thử. Dự án không huấn luyện mô hình ngôn ngữ mới.

## 3. Thiết kế và triển khai

[Kiến trúc, ERD và sơ đồ tuần tự](architecture.md) · [Hợp đồng](../contracts/README.md) · [Mã nguồn máy chủ](../backend/src/main/java/vn/smartnest/) · [Mã giao diện](../frontend/src/)

React đọc danh mục theo phiên. Nginx phục vụ web và chuyển tiếp HTTP cùng WebSocket. Boot 4.0.8 xử lý quyền, trạng thái và lệnh. PostgreSQL giữ dữ liệu lâu dài, Mosquitto nối backend với tiến trình giả lập Java. Java Simulator có tài khoản broker riêng. AI có thể đề xuất qua công cụ nhưng quyền ghi vẫn do Java quyết định.

Trong một nhà, chủ nhà chỉnh danh mục và tự động hóa. Thành viên có thể điều khiển, người xem chỉ đọc. Khóa yêu cầu chống lặp ở tầng HTTP, khóa duy nhất của PostgreSQL giới hạn lệnh đang chờ trên một thiết bị. Gói MQTT lặp được xử lý theo commandId. Lệnh quá hạn chờ 5 giây không tự phát lại. ACK muộn có sự kiện riêng.

Quạt phản ứng khi vượt ngưỡng 32°C hoặc xuống dưới 27°C qua ba mẫu liên tiếp theo mặc định. Trong khoảng giữa, hệ thống giữ nguyên trạng thái. Điều khiển tay tạm dừng quy tắc. Khi tắt tự động hóa, hệ thống xóa bộ đếm mà không gửi lệnh đảo nguồn. Bản ghi mỗi lần xét cho biết lý do thực thi hoặc bỏ qua.

## 4. Sản phẩm và kiểm thử

![Màn hình chạy từ Compose](../evaluation/results/web.png)

Biểu tượng trên mặt bằng và thẻ thiết bị dùng chung nguồn dữ liệu. Người dùng có thể xem tên trước khi điều khiển hoặc phóng to một phòng. Trợ lý hỏi lại khi còn nhiều đích và chỉ nhớ đích đơn nhất trong thời gian ngắn. Hệ thống hiển thị nguồn mô phỏng, lỗi và trạng thái chờ. Phiên bản thử nghiệm còn hỗ trợ lịch một lần, biểu đồ, mô hình 3D và nhập giọng nói có xác nhận.

Bằng chứng được liên kết tại [bảng kiểm](../CHECKLIST.md). Các ca tự động hóa dùng DB riêng và điều chỉnh mốc paused_until, cooldown để kiểm tra ranh giới mà không can thiệp đồng hồ máy. T14 dùng máy chủ trả lời giả lập rồi ngắt kết nối để kiểm tra hành vi lỗi. T16 chờ ESP32. [Hướng dẫn phần cứng và phiếu quan sát](../firmware/esp32/README.md) dành cho đợt đo độc lập.

## 5. Kết quả

### RQ1 · Hiểu câu lệnh tiếng Việt

Tổng cộng 150 ca gồm 30 phát triển và 120 kiểm thử. Mỗi nhóm kiểm thử có 20 ca. Chấm toàn bộ chuỗi thao tác theo nhãn. Không so độ giống câu trả lời. Đường gửi MQTT được thay bằng bộ ghi nhận trong thí nghiệm này. SHA-256 của tập test là ${hash('evaluation/datasets/test.jsonl')}.

${table(['Nhóm', 'Bộ luật', 'Mô hình từng lượt'], resultRows)}

${table(['Phương án', 'Đúng', 'Ca lỗi API', 'Ghi khi cần hỏi/từ chối', 'p50 ms', 'p95 ms'], [['Bộ luật', ...stats(base)], ...ai.map((a, i) => ['Mô hình ' + (i + 1), ...stats(a)])])}

![So sánh theo nhóm](../evaluation/results/rq1.svg)

${compare}

Mô hình dùng Qwen2.5-1.5B-Instruct Q4_K_M qua llama.cpp với 6 luồng CPU, cửa sổ 4.096 token, nhiệt độ 0 và một công cụ duy nhất để chuẩn hóa. Sau thử nghiệm phát triển, hệ thống bỏ danh mục dài khỏi prompt, bắt buộc gọi công cụ và giới hạn 48 token đầu ra. Java giải quyết đích theo cùng danh mục với bộ luật. Đây là so sánh hai luồng có và không có bước chuẩn hóa bằng mô hình. Xem [mã chấm và ngưỡng](../backend/src/test/java/vn/smartnest/EvaluationTest.java) và [prompt](../backend/src/main/java/vn/smartnest/Assistant.java).

Độ trễ trên tính theo cả tình huống, kể cả nhiều lượt, không tính thời gian điều khiển. Bộ luật đạt ${overall(base)}, dưới mục tiêu 90%. Mô hình cũng chưa đạt mục tiêu. Chưa thấy lợi thế về tỷ lệ đúng tổng thể của bước chuẩn hóa bằng mô hình trên bộ thử này. Nhóm diễn đạt khác có nhiều lỗi, chẳng hạn khi diễn đạt gián tiếp việc kéo rèm. Các lỗi diễn giải được giữ trong [log từng ca](../evaluation/results/rq1-test-rules-1.jsonl). ${modelStatus} Nhãn API_ERROR còn bao gồm trường hợp mô hình không trả đề xuất hợp lệ. Ở ca VN142 của ba lượt, không có lệnh được chuyển đi. Ca này vẫn được chấm sai. Không dùng kết quả stub để đánh giá mô hình. Chi phí API trả phí trong phép thử cục bộ bằng 0. Chưa đo điện năng hoặc khấu hao máy.

### RQ2 · Chờ thiết bị xác nhận

${table(
  ['Nhóm lỗi', 'CONFIRMED', 'FAILED', 'TIMED_OUT'],
  ['NORMAL', 'DROP_CMD', 'REJECT', 'DROP_ACK', 'LATE'].map((group) => [
    group,
    ...['CONFIRMED', 'FAILED', 'TIMED_OUT'].map(
      (s) => rq2.filter((r) => r.group === group && r.status === s).length,
    ),
  ]),
)}

Chính sách A giả định thành công tại PUBACK. Sổ thực thi cho thấy ${summary.A.FALSE}/100 lệnh chưa áp dụng ở thời điểm này, ${summary.A.TIE} trường hợp trùng mốc trong cùng mili giây nên không xác định thứ tự. Đây là chỉ số báo sớm, không đồng nghĩa ${summary.A.FALSE} thiết bị thất bại cuối cùng. Chính sách B có ${summary.B.FALSE}/${summary.B.TRUE + summary.B.FALSE} lần báo thành công sai trong các ca xác định được thứ tự. ${summary.unknown}/100 lệnh chưa có kết luận trong hạn, trong đó có thiết bị đã áp dụng nhưng mất hoặc chậm ACK.

Trong 20 ca bình thường, thời gian chờ thêm sau PUBACK có p50 ${pct(extra, 50)} ms và p95 ${pct(extra, 95)} ms. Kết quả đến từ [CSV gốc](../evaluation/results/rq2.csv). Tỷ lệ lỗi do kịch bản quyết định, không phải ước lượng tần suất lỗi trong nhà ở.

### RQ3 · Tải và độ trễ

Máy dùng Intel Core i7-12700H, Docker Desktop báo 20 CPU logic và khoảng 7,78 GiB RAM cho máy ảo. Tải được tạo trên một kết nối MQTT cho nhiều ID, không phải 100 kết nối vô tuyến riêng. Mỗi lượt khởi động 60 giây, đo 600 giây. Mỗi ID gửi một gói sau mỗi 5 giây. Hệ thống nhận một lệnh mỗi 2 giây. p50 và p95 tính trên các lệnh có ACK hợp lệ. Chỉ báo lượt đủ thời lượng, không trộn với pilot.

${table(['Thiết bị', 'Lần', 'Lưu/phát', 'Xác nhận/gửi', 'p50 ms', 'p95 ms', 'CPU TB', 'RAM đỉnh MiB'], bench)}

![Độ trễ theo mức tải](../evaluation/results/rq3.svg)

Đã thu ${bench.length}/9 lượt. Các số tài nguyên chỉ áp dụng cho backend, lấy mẫu 30 giây. [Dữ liệu từng lượt](../evaluation/results/rq3-full/). Các dịch vụ khác trên máy và việc tải thư viện cùng thời gian là yếu tố gây nhiễu. Không dùng kết quả này để cam kết năng lực máy chủ ngoài môi trường thử.

## 6. Kết luận và việc còn lại

Kiểm tra phản hồi đúng mã lệnh giúp tránh kết luận sớm trên bộ lỗi đã dựng, đổi lại phải đợi và chấp nhận một số trạng thái chưa biết. Chưa thể suy rộng theo phương ngữ hoặc phần cứng. Cần bổ sung người gán nhãn độc lập, chạy lại trên máy ít tải nền và ghi 30 lần quan sát LED. Dữ liệu cảm biến mẫu, tên nhà và tài khoản không đại diện cho hộ gia đình thực tế.

Chi phí trong [mục 9 kế hoạch](../PLAN.md) là dự trù 360.000 đồng cho phần cứng tối thiểu và 650.000 đồng nếu tính khoản dự phòng và API. Chưa có hóa đơn hoặc phép đo trên bo thật. Trước khi nộp, đối chiếu mẫu khoa và quy định khai báo hỗ trợ AI. Mã và tài liệu đã sử dụng trợ lý AI, cần được sinh viên rà soát, chạy lại và giải trình.

[Hướng dẫn vận hành](../README.md) · [Tái lập thực nghiệm](../evaluation/README.md) · [Kịch bản bảo vệ](demo/defense.md)
`
write(
  'docs/report.md',
  report.replace('bộ giả lập anh em với tiến trình backend', 'backend với tiến trình giả lập Java'),
)
const sheet = (head, rows) =>
  '<table><thead><tr>' +
  head.map((t) => '<th>' + t + '</th>').join('') +
  '</tr></thead><tbody>' +
  rows.map((row) => '<tr>' + row.map((t) => '<td>' + t + '</td>').join('') + '</tr>').join('') +
  '</tbody></table>'
const slides = [
  [
    'SmartNest AI',
    '<p>Trợ lý tiếng Việt điều khiển nhà thông minh có xác nhận từ thiết bị</p>',
    '<img src="../../evaluation/results/3d.png" alt="Mô hình căn nhà 3D">',
  ],
  [
    'Đèn sáng có chứng minh lệnh vừa gửi đã thành công?',
    '<p>Đèn có thể đã sáng từ trước. Cũng có thể một người khác vừa bật đèn.</p><p>Để biết lệnh nào được thực thi, hệ thống phải đối chiếu phản hồi với mã lệnh.</p>',
  ],
  [
    'Ba câu hỏi nghiên cứu',
    '<ol><li>Trợ lý hiểu đúng thiết bị, hành động và tham số trong bao nhiêu tình huống?</li><li>Đợi xác nhận giảm bao nhiêu lần báo thành công sai, và phải chờ thêm bao lâu?</li><li>Độ trễ và tỷ lệ nhận dữ liệu thay đổi thế nào khi tăng số thiết bị?</li></ol>',
  ],
  [
    'Một lệnh đi qua bốn bước',
    sheet(
      ['Thành phần', 'Trách nhiệm'],
      [
        ['React và trợ lý', 'Nhận yêu cầu, hỏi rõ khi có nhiều thiết bị'],
        ['Spring Boot', 'Kiểm tra quyền, ghi mã lệnh vào PostgreSQL'],
        ['Mosquitto', 'Chuyển lệnh đến đúng thiết bị'],
        ['Java Simulator', 'Thực thi và trả trạng thái kèm ACK'],
      ],
    ) + '<p>WebSocket báo thay đổi để các tab đọc lại trạng thái từ máy chủ.</p>',
  ],
  [
    'Điều khiển trực tiếp trên sơ đồ',
    '<p>10 khu vực có 47 mục điều khiển và 47 mục chỉ xem.</p><p>Thử “Bật đèn”, chọn phòng ngủ, chọn đèn học rồi nói “Tắt nó đi”.</p>',
    '<img src="../../evaluation/results/web.png" alt="Giao diện SmartNest đang chạy">',
  ],
  [
    'Cùng hết hạn, hai kết quả khác nhau',
    sheet(
      ['Sau 5 giây', 'Mất lệnh', 'Mất ACK'],
      [
        ['Broker đã nhận', 'Có', 'Có'],
        ['Thiết bị đã thực hiện', 'Không', 'Có'],
        ['Kết luận của trợ lý', 'Chưa xác nhận', 'Chưa xác nhận'],
      ],
    ) + '<p>Sổ riêng của bộ giả lập cung cấp đáp án để chấm hai trường hợp.</p>',
  ],
  [
    'Bộ luật hiểu đúng ' + score(base) + '/120 tình huống',
    sheet(['Nhóm', 'Bộ luật', 'Mô hình từng lượt'], resultRows) +
      '<small>Mỗi nhóm gồm 20 tình huống. ' +
      modelStatus +
      '</small>',
  ],
  [
    'Chờ ACK cho kết quả gì?',
    '<strong>' +
      summary.B.FALSE +
      '/' +
      summary.B.TRUE +
      '</strong><p>lần báo thành công sai trong nhóm đã xác nhận.</p><p>Trong 100 lệnh, 20 bị từ chối và ' +
      summary.unknown +
      ' hết hạn.</p>',
    '<div><h3>Thời gian chờ thêm</h3><p>Trung vị ' +
      pct(extra, 50) +
      ' ms<br>Phân vị 95 là ' +
      pct(extra, 95) +
      ' ms</p><small>Đo trên 20 ca bình thường. Tỷ lệ lỗi được đặt trước trong thí nghiệm.</small></div>',
  ],
  [
    'Độ trễ theo số thiết bị',
    sheet(['Thiết bị', 'Lượt', 'Gói lưu/phát', 'ACK/lệnh', 'p95 từng lượt (ms)'], byLoad) +
      '<p>Mỗi lượt đo 10 phút sau một phút khởi động. Mỗi thiết bị gửi số đo cách nhau 5 giây.</p><small>Máy cục bộ, nhiều ID trên cùng một kết nối MQTT. Tổng hợp ' +
      rq3.length +
      '/9 lượt đủ thời lượng.</small>',
  ],
  [
    'Giới hạn của bằng chứng',
    '<p>ACK cho biết phần mềm thiết bị đã xử lý lệnh. Để kết luận LED phát sáng, cần quan sát độc lập trên mạch.</p><p>Tiếp theo cần đo 30 lượt trên ESP32 và bổ sung câu thử từ người nói nhiều vùng miền.</p>',
  ],
]
const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SmartNest AI · Trình bày đồ án</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#142924;color:#14352d;font-family:"Segoe UI",Arial,sans-serif}main{height:100vh;display:grid;place-content:center}
section{width:min(100vw,177.7778vh);aspect-ratio:16/9;padding:5% 6%;font-size:min(2.3vw,4.088vh);background:#f8f8f1;display:grid;align-items:center;position:relative}
section.pair{grid-template-columns:1fr 1.15fr;gap:5%}section:nth-child(1),section:nth-child(6),section:nth-child(10){background:#113e32;color:#fffcf3}
h1{font-size:1.87em;line-height:1.14;letter-spacing:-.032em;margin:0 0 .55em}
p,li{font-size:1em;line-height:1.46;margin:.82em 0}
img{display:block;max-width:100%;max-height:min(43vw,76vh);object-fit:contain}
small{font-size:.67em;display:block;margin-top:1.1em;line-height:1.4}
strong{font-size:3.6em;color:#187653}
table{width:100%;font-size:.82em;border-collapse:collapse}td,th{border-bottom:1px solid #97b4aa88;text-align:left;padding:.47em .3em}
footer{position:absolute;bottom:3%;left:6%;font-size:.55em;opacity:.75}
@media screen{section:not(.show){display:none}}@page{size:13.33333in 7.5in;margin:0}@media print{body,main{display:block;height:auto}section{width:100%;height:7.5in;page-break-after:always;print-color-adjust:exact}section:last-child{page-break-after:auto}}
</style></head><body><main>${slides.map(([title, body, image], i) => '<section class="' + (image ? 'pair ' : '') + (i === 0 ? 'show' : '') + '"><div><h1>' + title + '</h1>' + body + '</div>' + (image || '') + '<footer>SmartNest AI · ' + (i + 1) + ' / 10</footer></section>').join('')}</main>
<script>let index=0;const pages=document.querySelectorAll('section');function show(i){pages[index].classList.remove('show');index=Math.max(0,Math.min(i,pages.length-1));pages[index].classList.add('show')}onkeydown=e=>{if(['ArrowRight',' ','PageDown'].includes(e.key))show(index+1);if(['ArrowLeft','PageUp'].includes(e.key))show(index-1);if(e.key==='Home')show(0);if(e.key==='End')show(9)};onclick=e=>show(index+(e.clientX>innerWidth/3?1:-1))</script></body></html>`
write('docs/demo/slides.html', html)
