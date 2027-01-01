/*
 * Voc Lang Eng: báo đơn mới và gửi link tải tài liệu. Cách cài: HUONG-DAN.md cùng thư mục.
 * Chạy trên Google Apps Script bằng tài khoản của chủ trang. Tài khoản đó phải là Owner hoặc Editor của dự án Firebase.
 *
 *   baoDonMoi()  tự chạy 5 phút một lần: gửi link cho đơn đã duyệt ở trang quản trị trên web, và báo chủ trang khi có đơn mới
 *   doGet()      trang dự phòng, chỉ chủ trang mở được: danh sách đơn, gửi link, ghi "chưa thấy tiền", hủy
 *   setup()      bấm chạy một lần lúc cài: bật báo đơn và kiểm tra
 *
 * File này nằm ở kho mã công khai nên KHÔNG ghi khóa vào đây. Khóa nằm ở Project Settings, mục Script Properties:
 *   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
 *   không bắt buộc: OWNER_EMAIL (nơi nhận báo đơn), REPLY_TO (nơi nhận thư trả lời của người mua)
 */
var PROJECT = 'voc-lang-eng';
var SITE = 'Voc Lang Eng';
var SITE_URL = 'https://vinhpx95.github.io/voc-eng/';
var HOURS = 24;
/** Mỗi chủ đề một file zip trong kho R2, tên đúng như dưới đây. */
var FILES = {
  'hang-ngay.zip': 'Giao tiếp hằng ngày',
  'du-hoc.zip': 'Du học',
  'du-lich.zip': 'Du lịch nước ngoài',
  'phong-van.zip': 'Phỏng vấn xin việc',
  'hop-hanh.zip': 'Họp hành',
  'trinh-bay.zip': 'Thuyết trình',
  'khach-hang.zip': 'Khách hàng và bán hàng',
  'cong-so.zip': 'Công sở hằng ngày'
};
/** Giá phải khớp với src/lib/shop.ts trên web. */
var PACKS = {
  'lam-quen': { name: 'Làm quen', price: 39000, files: ['hang-ngay.zip'] },
  'di-du-hoc': { name: 'Đi du học', price: 59000, files: ['du-hoc.zip', 'du-lich.zip'] },
  'di-lam': { name: 'Đi làm', price: 79000, files: ['phong-van.zip', 'hop-hanh.zip', 'trinh-bay.zip', 'khach-hang.zip', 'cong-so.zip'] },
  'full': { name: 'Full', price: 119000, files: Object.keys(FILES) }
};
var STATUS = { reported: 'Đã báo chuyển khoản', approved: 'Đang chờ gửi link', unpaid: 'Chưa thấy tiền', pending: 'Chưa báo chuyển khoản', sent: 'Đã gửi link', cancelled: 'Đã hủy' };

/* ---------- Tiện ích ---------- */
function prop_(k) { return (PropertiesService.getScriptProperties().getProperty(k) || '').trim(); }
function owner_() { return prop_('OWNER_EMAIL') || Session.getEffectiveUser().getEmail(); }
function time_(d) { return d ? Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'HH:mm dd/MM/yyyy') : ''; }
function vnd_(n) { return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' đ'; }
function esc_(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}
/** Web app đã đặt "Only myself". Đây là lớp kiểm tra thứ hai. */
function onlyOwner_() {
  var a = Session.getActiveUser().getEmail(), b = Session.getEffectiveUser().getEmail();
  if (!a || a !== b) throw new Error('Chỉ chủ trang dùng được phần này.');
}
function pageUrl_() { return ScriptApp.getService().getUrl() || ''; }

/* ---------- Đơn hàng ở Firestore ---------- */
var FS = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents';
function fs_(path, method, body) {
  var res = UrlFetchApp.fetch(FS + path, {
    method: method || 'get', contentType: 'application/json', payload: body ? JSON.stringify(body) : undefined, muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Goog-User-Project': PROJECT }
  });
  var code = res.getResponseCode(), text = res.getContentText();
  if (code === 404 && !method) return null;
  if (code >= 300) throw new Error('Firestore ' + code + ': ' + text.slice(0, 300));
  return JSON.parse(text || '{}');
}
function read_(doc) {
  var o = { id: doc.name.split('/').pop() };
  Object.keys(doc.fields || {}).forEach(function (k) {
    var v = doc.fields[k];
    o[k] = 'timestampValue' in v ? new Date(v.timestampValue) : 'integerValue' in v ? Number(v.integerValue) : v.stringValue;
  });
  return o;
}
function order_(id) {
  if (!/^[A-Za-z0-9]+_[a-z-]+$/.test(id || '') || !PACKS[id.split('_')[1]]) throw new Error('Mã đơn không đúng.');
  var d = fs_('/orders/' + id);
  if (!d) throw new Error('Không tìm thấy đơn này.');
  return read_(d);
}
function query_(q) {
  q.from = [{ collectionId: 'orders' }];
  return fs_(':runQuery', 'post', { structuredQuery: q }).filter(function (r) { return r.document; }).map(function (r) { return read_(r.document); })
    .filter(function (o) { return PACKS[o.pack]; });
}
function write_(id, data) {
  var fields = {}, mask = Object.keys(data).map(function (k) {
    fields[k] = data[k] instanceof Date ? { timestampValue: data[k].toISOString() } : { stringValue: String(data[k]) };
    return 'updateMask.fieldPaths=' + k;
  });
  fs_('/orders/' + id + '?' + mask.join('&') + '&currentDocument.exists=true', 'patch', { fields: fields });
}

/* ---------- Link tải có hạn từ kho R2 (chữ ký AWS Signature V4) ---------- */
function bytes_(s) { return Utilities.newBlob(s).getBytes(); }
function hex_(b) { return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join(''); }
function hmac_(key, s) { return Utilities.computeHmacSha256Signature(bytes_(s), typeof key === 'string' ? bytes_(key) : key); }
function sha_(s) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
function enc_(s) { return encodeURIComponent(s).replace(/[!'()*]/g, function (c) { return '%' + c.charCodeAt(0).toString(16).toUpperCase(); }); }
function link_(file, hours, now) {
  var account = prop_('R2_ACCOUNT_ID'), key = prop_('R2_ACCESS_KEY_ID'), secret = prop_('R2_SECRET_ACCESS_KEY'), bucket = prop_('R2_BUCKET');
  if (!account || !key || !secret || !bucket) throw new Error('Chưa điền đủ 4 dòng R2 trong Script Properties.');
  var host = account + '.r2.cloudflarestorage.com', path = '/' + enc_(bucket) + '/' + enc_(file);
  var stamp = (now || new Date()).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), day = stamp.slice(0, 8), scope = day + '/auto/s3/aws4_request';
  var q = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': key + '/' + scope, 'X-Amz-Date': stamp,
    'X-Amz-Expires': String(Math.round(hours * 3600)), 'X-Amz-SignedHeaders': 'host', 'response-content-disposition': 'attachment; filename="' + file + '"'
  };
  var query = Object.keys(q).sort().map(function (k) { return enc_(k) + '=' + enc_(q[k]); }).join('&');
  var ask = ['GET', path, query, 'host:' + host + '\n', 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  var sign = hmac_(hmac_(hmac_(hmac_('AWS4' + secret, day), 'auto'), 's3'), 'aws4_request');
  return 'https://' + host + path + '?' + query + '&X-Amz-Signature=' + hex_(hmac_(sign, ['AWS4-HMAC-SHA256', stamp, scope, sha_(ask)].join('\n')));
}
/** File có trong kho không, và nặng bao nhiêu MB. Chỉ tải về đúng một byte. */
function size_(file) {
  var res = UrlFetchApp.fetch(link_(file, 0.1), { headers: { Range: 'bytes=0-0' }, muteHttpExceptions: true }), code = res.getResponseCode();
  if (code === 404) throw new Error('Chưa có file ' + file + ' trong kho.');
  if (code !== 206) throw new Error('Không mở được file ' + file + ' (mã ' + code + ').');
  var h = res.getHeaders(), range = h['Content-Range'] || h['content-range'] || '';
  return Math.max(1, Math.round(Number(range.split('/')[1] || 0) / 1048576));
}

/* ---------- 1. Chạy 5 phút một lần: gửi link và báo đơn mới ---------- */
function baoDonMoi() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try { guiDonDaDuyet_(); baoDonCho_(); } finally { lock.releaseLock(); }
}
function status_(s) { return query_({ where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: s } } } }); }
/** Đơn mà người quản trị đã bấm "Đã thấy tiền, gửi link" trên trang quản trị. Lỗi thì lần chạy sau thử lại, và chỉ báo chủ trang một lần cho mỗi lỗi. */
function guiDonDaDuyet_() {
  status_('approved').forEach(function (o) {
    try { send_(o); } catch (e) {
      var why = String(e.message || e).slice(0, 300);
      console.log('Chưa gửi được đơn ' + o.id + ': ' + why);
      if (o.note === why) return;
      try {
        write_(o.id, { note: why });
        MailApp.sendEmail({ to: owner_(), name: SITE, subject: SITE + ': chưa gửi được link cho một đơn', body: 'Đơn ' + o.transfer + ' của ' + o.email + ' chưa gửi được link tải.\nLý do: ' + why + '\n\nMáy sẽ tự thử lại 5 phút một lần. Xem đơn: ' + admin_(o) });
      } catch (again) { console.log(again.message); }
    }
  });
}
/** Trang quản trị trên web, mở sẵn đúng đơn này. */
function admin_(o) { return SITE_URL + 'quan-tri/#tim=' + encodeURIComponent(o.code); }
function baoDonCho_() {
  var list = status_('reported').filter(function (o) { return !o.notifiedAt || o.reportedAt > o.notifiedAt; });
  if (!list.length) return;
  var html = list.map(function (o) {
    return '<div style="border:1px solid #d1d5db;border-radius:12px;padding:14px 16px;margin:0 0 12px"><b style="font-size:18px">' + vnd_(o.price) + '</b> · Gói ' + PACKS[o.pack].name +
      '<br>Nội dung chuyển khoản: <b>' + esc_(o.transfer) + '</b><br>Người mua: ' + esc_(o.email) + '<br><span style="color:#6b7280">Báo lúc ' + time_(o.reportedAt) + '</span>' + odd_(o) +
      '<br><a href="' + esc_(admin_(o)) + '" style="display:inline-block;margin-top:12px;padding:11px 18px;background:#0f766e;color:#fff;border-radius:10px;text-decoration:none;font-weight:bold">Xem đơn và gửi link</a></div>';
  }).join('');
  MailApp.sendEmail({
    to: owner_(), name: SITE, subject: SITE + ': ' + list.length + ' đơn báo đã chuyển khoản',
    body: list.map(function (o) { return vnd_(o.price) + ' · ' + o.transfer + ' · ' + o.email + '\n' + admin_(o); }).join('\n\n'),
    htmlBody: '<div style="font:15px/1.6 Arial,sans-serif;color:#1f2937;max-width:560px"><p>Bạn mở app ngân hàng, tìm khoản chuyển đúng số tiền và nội dung. Thấy tiền rồi mới bấm gửi link.</p>' + html + '</div>'
  });
  var now = new Date();
  list.forEach(function (o) { write_(o.id, { notifiedAt: now }); });
}
/** Giá do trình duyệt người mua ghi vào đơn, nên phải đối chiếu lại với giá bán. */
function odd_(o) {
  var right = PACKS[o.pack].price;
  return o.price === right ? '' : '<p style="background:#fef3c7;border-radius:10px;padding:10px 12px;margin:10px 0 0">Đơn ghi ' + vnd_(o.price) + ' nhưng gói này đang bán ' + vnd_(right) + '. Bạn xem kỹ số tiền nhận được.</p>';
}

/* ---------- 2. Gửi link cho người mua ---------- */
function letter_(o, files, until) {
  var pack = PACKS[o.pack].name, hi = 'Chào ' + (o.name || 'bạn') + ',';
  return {
    to: o.email, name: SITE, replyTo: prop_('REPLY_TO') || owner_(), subject: 'Link tải tài liệu gói ' + pack + ' của ' + SITE,
    body: hi + '\n\nCảm ơn bạn đã mua gói ' + pack + '. Link tải của bạn đây:\n\n' + files.map(function (f) { return f.name + ' (' + f.mb + ' MB)\n' + f.url; }).join('\n\n') +
      '\n\nLink dùng được đến ' + time_(until) + '. Bạn tải về và lưu lại nhé.\nLink hết hạn mà chưa kịp tải? Bạn trả lời thư này, bên mình gửi link mới.\n\nChúc bạn nói tiếng Anh ngày càng tự nhiên!\n' + SITE + ' · ' + SITE_URL,
    htmlBody: '<div style="font:16px/1.6 Arial,sans-serif;color:#1f2937;max-width:560px"><p>' + esc_(hi) + '</p><p>Cảm ơn bạn đã mua <b>gói ' + pack + '</b>. Link tải của bạn đây:</p>' +
      files.map(function (f) {
        return '<p style="margin:0 0 12px"><a href="' + esc_(f.url) + '" style="display:block;padding:13px 18px;background:#0f766e;color:#fff;border-radius:12px;text-decoration:none"><b>Tải ' + f.name + '</b> · ' + f.mb + ' MB</a></p>';
      }).join('') +
      '<p>Link dùng được đến <b>' + time_(until) + '</b>. Bạn tải về và lưu lại nhé.</p>' +
      '<p>File tải về là file nén (.zip). Trên điện thoại, bạn mở ứng dụng Tệp rồi chạm vào file để giải nén. Trên máy tính, bấm chuột phải rồi chọn Giải nén.</p>' +
      '<p>Link hết hạn mà chưa kịp tải? Bạn trả lời thư này, bên mình gửi link mới.</p>' +
      '<p>Chúc bạn nói tiếng Anh ngày càng tự nhiên!<br><a href="' + SITE_URL + '" style="color:#0f766e">' + SITE + '</a></p></div>'
  };
}
/** Ghi "đã gửi" trước rồi mới gửi thư: nếu ghi sau mà lỗi, script sẽ gửi lại mãi mỗi 5 phút. Thư lỗi thì trả đơn về chờ gửi.
 *  File nào chưa có trong kho thì dừng từ đầu, không gửi thư thiếu. paidAt là lúc thấy tiền, chỉ ghi lần đầu, để tính doanh thu. */
function send_(o) {
  if (o.status === 'cancelled') throw new Error('Đơn đã hủy, không gửi được.');
  var now = new Date(), until = new Date(now.getTime() + HOURS * 36e5);
  var files = PACKS[o.pack].files.map(function (f) { return { name: FILES[f], mb: size_(f), url: link_(f, HOURS, now) }; });
  var mark = { status: 'sent', sentAt: now, updatedAt: now };
  if (!o.paidAt || o.createdAt > o.paidAt) mark.paidAt = now; // createdAt mới hơn: đơn đã hủy rồi mua lại
  write_(o.id, mark);
  try { MailApp.sendEmail(letter_(o, files, until)); }
  catch (e) { write_(o.id, { status: 'approved' }); throw e; }
  if (o.note) try { write_(o.id, { note: '' }); } catch (e) { console.log(e.message); }
  return until;
}
/** Nút "Gửi link tải" ở trang dự phòng này. */
function guiLink(id) {
  onlyOwner_();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('Đang bận gửi đơn khác, bạn thử lại sau vài giây.');
  try {
    var o = order_(id), until = send_(o);
    return 'Đã gửi link tới ' + o.email + '. Link dùng đến ' + time_(until) + '.';
  } finally { lock.releaseLock(); }
}
/** Nút "Chưa thấy tiền" và "Hủy đơn". */
function ghiDon(id, status) {
  onlyOwner_();
  if (status !== 'unpaid' && status !== 'cancelled') throw new Error('Trạng thái không đúng.');
  var o = order_(id);
  if (o.status === 'sent') throw new Error('Đơn đã gửi link rồi.');
  write_(o.id, { status: status, updatedAt: new Date() });
  return status === 'unpaid' ? 'Đã ghi là chưa thấy tiền. Người mua mở lại gói này trên web sẽ thấy lời nhắc.' : 'Đã hủy đơn.';
}

/* ---------- 3. Trang quản lý ---------- */
function html_(title, body) {
  return HtmlService.createHtmlOutput('<!doctype html><html lang="vi"><head><meta charset="utf-8"><base target="_top"><style>' +
    'body{font:16px/1.5 Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px 16px 40px;color:#1f2937}h1{font-size:22px}h2{font-size:17px;margin:24px 0 8px}a{color:#0f766e}' +
    '.card{display:block;border:1px solid #d1d5db;border-radius:14px;padding:14px 16px;margin:0 0 10px;color:inherit;text-decoration:none;overflow-wrap:anywhere}.mute{color:#6b7280;font-size:14px}' +
    '.say{border-radius:12px;padding:12px 14px;background:#ecfdf5}.say.bad{background:#ffe4e6}.warn{border-radius:12px;padding:12px 14px;background:#fef3c7}' +
    'button{display:block;width:100%;min-height:48px;margin:10px 0 0;border:0;border-radius:12px;background:#e5e7eb;color:#1f2937;font:inherit;font-weight:bold;cursor:pointer}button.go{background:#0f766e;color:#fff}button:disabled{opacity:.5}' +
    '</style></head><body>' + body + '</body></html>').setTitle(title).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    onlyOwner_();
    if (p.id) return onePage_(order_(p.id));
    if (p.kiem) return html_('Kiểm tra', '<h1>Kiểm tra</h1>' + checks_().map(function (c) { return '<p class="say' + (c[0] ? '' : ' bad') + '">' + (c[0] ? '✔ ' : '✘ ') + esc_(c[1]) + '</p>'; }).join('') + back_());
    return listPage_();
  } catch (err) { return html_('Lỗi', '<h1>Có lỗi</h1><p class="say bad">' + esc_(err.message || err) + '</p>' + back_()); }
}
function back_() { return '<p><a href="' + esc_(pageUrl_()) + '">Xem mọi đơn</a></p>'; }
function listPage_() {
  var url = pageUrl_(), all = query_({ orderBy: [{ field: { fieldPath: 'updatedAt' }, direction: 'DESCENDING' }], limit: 200 });
  var body = Object.keys(STATUS).map(function (s) {
    var list = all.filter(function (o) { return o.status === s; });
    return !list.length ? '' : '<h2>' + STATUS[s] + ' (' + list.length + ')</h2>' + list.map(function (o) {
      return '<a class="card" href="' + esc_(url + '?id=' + o.id) + '"><b>' + vnd_(o.price) + '</b> · Gói ' + PACKS[o.pack].name + '<br>' + esc_(o.email) + '<br><span class="mute">' + esc_(o.transfer) + ' · ' + time_(o.updatedAt) + '</span></a>';
    }).join('');
  }).join('');
  return html_('Đơn tài liệu', '<h1>Đơn tài liệu</h1>' + (body || '<p>Chưa có đơn nào.</p>') + '<p class="mute">Hiện 200 đơn mới nhất. <a href="' + esc_(url) + '?kiem=1">Kiểm tra cài đặt</a></p>');
}
function onePage_(o) {
  var note = { pending: 'Người mua chưa bấm “Tôi đã chuyển khoản”. Thấy tiền rồi hãy gửi.', sent: 'Đã gửi link lúc ' + time_(o.sentAt) + '. Bấm gửi lại thì người mua nhận link mới.', approved: 'Đơn đã duyệt, máy sẽ gửi link trong khoảng 5 phút.', unpaid: 'Bạn đã ghi là chưa thấy tiền.', cancelled: 'Đơn đã hủy.' }[o.status] || '';
  return html_('Đơn ' + o.code, '<h1>Gói ' + PACKS[o.pack].name + ' · ' + vnd_(o.price) + '</h1><div class="card">Nội dung chuyển khoản<br><b>' + esc_(o.transfer) + '</b><br><br>Người mua<br><b>' + esc_(o.email) + '</b>' + (o.name ? '<br>' + esc_(o.name) : '') +
    '<br><br><span class="mute">Tạo ' + time_(o.createdAt) + (o.reportedAt ? '<br>Báo chuyển khoản ' + time_(o.reportedAt) : '') + '</span></div>' + (note ? '<p class="warn">' + note + '</p>' : '') + odd_(o) +
    '<div id="act">' + (o.status === 'cancelled' ? '' : '<p>Chỉ gửi khi bạn đã thấy tiền trong tài khoản, đúng số tiền và nội dung.</p><button class="go" onclick="run(\'guiLink\')">' + (o.status === 'sent' ? 'Gửi lại link mới' : 'Đã thấy tiền, gửi link tải') + '</button>') +
    (o.status === 'sent' || o.status === 'cancelled' ? '' : (o.status === 'unpaid' ? '' : '<button onclick="run(\'ghiDon\',\'unpaid\')">Chưa thấy tiền</button>') + '<button onclick="if(confirm(\'Hủy đơn này?\'))run(\'ghiDon\',\'cancelled\')">Hủy đơn</button>') +
    '</div><div id="say" role="status"></div>' + back_() +
    '<script>var id=' + JSON.stringify(o.id) + ';function say(t,bad){var p=document.createElement("p");p.className="say"+(bad?" bad":"");p.textContent=t;var s=document.getElementById("say");s.innerHTML="";s.appendChild(p)}' +
    'function lock(v){document.querySelectorAll("button").forEach(function(b){b.disabled=v})}' +
    'function run(f,s){lock(true);say("Đang làm, bạn chờ vài giây…");google.script.run.withSuccessHandler(function(t){document.getElementById("act").innerHTML="";say(t)}).withFailureHandler(function(e){lock(false);say(e.message||String(e),true)})[f](id,s)}</script>');
}

/* ---------- 4. Cài đặt và kiểm tra ---------- */
function checks_() {
  var out = [], tryIt = function (good, f) { try { out.push([true, good + f()]); } catch (e) { out.push([false, e.message]); } };
  tryIt('Đọc được đơn hàng: ', function () { return query_({ limit: 50 }).length + ' đơn.'; });
  Object.keys(FILES).forEach(function (f) { tryIt('Có file ' + f + ': ', function () { return size_(f) + ' MB.'; }); });
  var n = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'baoDonMoi'; }).length;
  out.push([n === 1, n === 1 ? 'Báo đơn mới đang bật, 5 phút một lần.' : 'Báo đơn mới chưa bật. Bạn chạy hàm setup một lần.']);
  out.push([!!pageUrl_(), pageUrl_() ? 'Trang quản lý đã triển khai.' : 'Trang quản lý chưa triển khai (bước 5). Trước bước đó thì dòng này báo lỗi là đúng.']);
  out.push([true, 'Báo đơn mới gửi tới ' + owner_() + '. Người mua trả lời thư thì về ' + (prop_('REPLY_TO') || owner_()) + '.']);
  return out;
}
function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'baoDonMoi') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('baoDonMoi').timeBased().everyMinutes(5).create();
  checks_().forEach(function (c) { console.log((c[0] ? 'OK   ' : 'LỖI  ') + c[1]); });
}
