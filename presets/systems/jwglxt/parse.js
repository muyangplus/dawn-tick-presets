/**
 * parse.js —— 正方教务课表解析器（最小可运行示例）
 *
 * 契约（详见 sandbox/adapter-contract.md）：
 *   - 唯一导出：export function parse({ html, url, hints })
 *   - 输入只读，禁止任何 IO / 网络 / 动态求值
 *   - 必须纯函数式返回：{ events: [{ title, dayOfWeek, periodStart, periodEnd, room, teacher, weeks }] }
 *   - 有 parse.js 就必须有 fixtures/（页面样本 + 期望事件）
 *
 * 本示例只做最小实现：从正方课表页的网格里抓取形如 id="1-3" 的格子（星期一第 3 节起），
 * 不解析周次与同格多门课。生产级解析器请自行补齐。
 */

/** 从一段 HTML 里剥掉标签，返回纯文本（用于格子内容）。 */
function stripTags(fragment) {
  return fragment
    .replace(/<br\s*\/?>/gi, '\u0001')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .trim();
}

/**
 * 按格子 id 提取事件。正方网格的格子 id 是 "日-节"：
 *   日 1..7 对应星期一到星期日，节是起始节次；rowspan 是连续占用的节数。
 */
function collectCells(html) {
  const events = [];
  const cellRe = /<td\b([^>]*)>([\s\S]*?)<\/td>/gi;
  let match = cellRe.exec(html);
  while (match !== null) {
    const id = /(?:^|\s)id\s*=\s*["']\s*(\d{1,2})\s*[-_]\s*(\d{1,2})\s*["']/i.exec(match[1]);
    const text = stripTags(match[2]);
    if (id !== null && text !== '') {
      const dayOfWeek = Number(id[1]);
      const periodStart = Number(id[2]);
      const span = Number(/(?:^|\s)rowspan\s*=\s*["']?\s*(\d{1,2})/i.exec(match[1])?.[1] ?? 1);
      if (dayOfWeek >= 1 && dayOfWeek <= 7 && periodStart >= 1) {
        events.push({ dayOfWeek, periodStart, periodEnd: periodStart + Math.max(span, 1) - 1, text });
      }
    }
    match = cellRe.exec(html);
  }
  return events;
}

/** 把单元格文本拆成标题 / 教师 / 教室。 */
function splitCellText(text) {
  const parts = text.split('\u0001').map((part) => part.trim()).filter((part) => part !== '');
  const title = parts[0] ?? '';
  let teacher;
  let room;
  for (const part of parts.slice(1)) {
    const teacherMatch = /^(.+?)\s*老师$/.exec(part);
    if (teacherMatch !== null) {
      teacher = teacherMatch[1];
      continue;
    }
    const roomMatch = /^([A-Za-z]?\d{2,4}(?:[-号]?\d{0,4})?)$/.exec(part);
    if (roomMatch !== null) {
      room = part;
      continue;
    }
    room = room ?? part;
  }
  return { title, teacher, room };
}

/**
 * @param {{ html: string }} input
 * @returns {{ events: Array<object> }}
 */
export function parse({ html }) {
  const events = [];
  for (const cell of collectCells(html)) {
    const { title, teacher, room } = splitCellText(cell.text);
    if (title === '') continue;
    events.push({
      title,
      dayOfWeek: cell.dayOfWeek,
      periodStart: cell.periodStart,
      periodEnd: cell.periodEnd,
      room: room ?? '',
      teacher: teacher ?? '',
      weeks: [],
    });
  }
  return { events };
}
