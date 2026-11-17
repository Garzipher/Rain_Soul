import { describe, expect, it } from 'vitest';
import { assetFixture } from './assets-helper';

describe('作品导图存储安全', () => {
  it('读取已有剧情时不写入数据库，剧情修改后导图显示最新内容', () => {
    const fixture = assetFixture();
    try {
      let state = fixture.change({ type: 'createOutline', kind: 'chapter', parentId: null, title: '原剧情' });
      const id = state.outlines[0].id;
      fixture.change({ type: 'updateOutline', id, title: '新剧情', summary: '新摘要', chapterId: fixture.chapterId });
      const before = (fixture.db.prepare('SELECT total_changes() AS count').get() as { count: number }).count;
      state = fixture.state();
      expect((fixture.db.prepare('SELECT total_changes() AS count').get() as { count: number }).count).toBe(before);
      expect(state.mindMap!.nodes.find(node => node.id === id)).toMatchObject({ title: '新剧情', note: '新摘要', readOnly: true });
      expect(state.outlines.find(node => node.id === id)?.chapterId).toBe(fixture.chapterId);
    } finally { fixture.db.close(); }
  });
});
