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
  it('通过导图修改剧情标题和摘要时写入原节点并保留正文关联与历史', () => {
    const fixture = assetFixture();
    try {
      const state = fixture.change({ type: 'createOutline', kind: 'chapter', parentId: null, title: '原剧情' });
      const id = state.outlines[0].id;
      fixture.change({ type: 'updateOutline', id, title: '原剧情', summary: '原摘要', chapterId: fixture.chapterId });
      fixture.change({ type: 'renameMindMapNode', id, title: '导图标题' });
      const updated = fixture.change({ type: 'updateMindMapNote', id, note: '导图摘要' });
      expect(updated.outlines[0]).toMatchObject({ id, title: '导图标题', summary: '导图摘要', chapterId: fixture.chapterId });
      expect(updated.mindMap!.nodes.find(node => node.id === id)).toMatchObject({ title: '导图标题', note: '导图摘要' });
      expect(fixture.db.prepare("SELECT revision,phase FROM asset_history WHERE entity_kind='outline_node' AND entity_id=? AND revision IN (4,5) ORDER BY revision,phase").all(id)).toHaveLength(4);
      expect(fixture.db.prepare('SELECT count(*) AS count FROM mind_map_node WHERE id=?').get(id)).toEqual({ count: 0 });
      expect(() => fixture.change({ type: 'renameMindMapNode', id: crypto.randomUUID(), title: '不存在' })).toThrow();
    } finally { fixture.db.close(); }
  });
});
