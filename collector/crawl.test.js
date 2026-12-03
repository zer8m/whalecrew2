const test = require('node:test');
const assert = require('node:assert');
const { parseList, parseBody } = require('./crawl.js');

test('목록 행 → API 모양', () => {
  const html = `<table><tr><th>번호</th></tr>
  <tr class=" b-top-box"><td><div class="b-title-box"><a href="?mode=view&amp;articleNo=600975&amp;article.offset=0" title="x">
   [졸업논문]제출 안내(12.18(금)까지) &#034;필독&#034; </a><div class="b-etc-box"><p class="b-file b-zip"></p></div>
   <span class="b-writer">학부조교</span><span class="b-date">
     26.10.16</span></div></td></tr></table>`;
  const [r] = parseList(html);
  assert.equal(r.article_no, 600975);
  assert.equal(r.article_title, '[졸업논문]제출 안내(12.18(금)까지) "필독"');
  assert.equal(r.writer_nm, '학부조교');
  assert.equal(r.attach_cnt, 1);
  assert.equal(new Date(r.update_dt.time + 9 * 3600e3).toISOString().slice(0, 10), '2026-10-16');
});

test('본문은 fr-view부터 첨부 영역 전까지', () => {
  const b = parseBody('<td class="b-title-box">제목</td><div class="fr-view"><p>12월 18일까지 제출</p></div><div class="b-file-box">첨부</div>');
  assert.match(b, /12월 18일까지/);
  assert.doesNotMatch(b, /첨부/);
});
