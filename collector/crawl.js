// 예비 경로: 학교 API가 막혔을 때 학과 홈페이지 게시판(같은 CMS, 같은 게시판 번호)을 직접 읽는다.
// 결과는 API 응답(RESULT)과 같은 모양이라 collect.js의 toItems를 그대로 쓴다.
const E = require('../extension/extract.js');

const BODY_DAYS = 60; // 이보다 오래된 글은 본문을 안 읽는다(요청 수 제한)
const DELAY = 300;    // 학과 서버 부담·차단 방지
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dec = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n));

async function get(url) {
  await sleep(DELAY);
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  return r.text();
}

// 목록 HTML → [{article_no, article_title, writer_nm, attach_cnt, update_dt}]
function parseList(html) {
  const rows = [];
  for (const tr of html.split(/<tr[\s>]/).slice(1)) {
    const a = tr.match(/href="\?mode=view&amp;articleNo=(\d+)[^"]*"[^>]*>([\s\S]*?)<\/a>/);
    if (!a) continue;
    const date = (tr.match(/class="b-date">\s*(\d{2,4})\.(\d{1,2})\.(\d{1,2})/) || []);
    const y = date[1] ? (date[1].length === 2 ? 2000 + +date[1] : +date[1]) : 0;
    rows.push({
      article_no: +a[1],
      article_title: dec(a[2].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim(),
      writer_nm: dec((tr.match(/class="b-writer">([^<]*)/) || [])[1] || '').trim(),
      attach_cnt: /class="b-file/.test(tr) ? 1 : 0,
      update_dt: y ? { time: Date.UTC(y, date[2] - 1, date[3]) - 9 * 3600e3 } : null, // KST 자정
    });
  }
  return rows;
}

// 상세 HTML → 본문 HTML(없으면 '')
function parseBody(html) {
  const s = html.indexOf('class="fr-view"');
  const from = s >= 0 ? s : html.indexOf('b-title-box');
  if (from < 0) return '';
  let to = html.indexOf('b-file-box', from);
  if (to < 0) to = html.indexOf('</table>', from);
  return html.slice(from, to > 0 ? to : from + 20000);
}

// 게시판 1개 → API RESULT 모양 배열
async function crawlBoard(board, limit = 50) {
  const rows = parseList(await get(`${board.url}?mode=list&articleLimit=${limit}`));
  // 공지 고정글이 목록 위에 반복될 수 있다
  const seen = new Set();
  const uniq = rows.filter((x) => !seen.has(x.article_no) && seen.add(x.article_no));
  const cut = Date.now() - BODY_DAYS * 864e5;
  for (const x of uniq) {
    x.article_text = '';
    if (E.classify(x.article_title) === 'info' || !x.update_dt || x.update_dt.time < cut) continue;
    try { x.article_text = parseBody(await get(`${board.url}?mode=view&articleNo=${x.article_no}`)); } catch (e) { /* 본문 실패 시 제목만으로 판정 */ }
  }
  return uniq;
}

module.exports = { crawlBoard, parseList, parseBody };
