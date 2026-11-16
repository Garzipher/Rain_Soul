import { describe, expect, it } from 'vitest';
import { mindMapActionSchema, mindMapNodeSchema } from '../../src/shared/mind-map-schema';

describe('思维导图契约', () => {
  const id = '11111111-1111-4111-8111-111111111111';

  it('接受带笔记、知识引用和布局的多层节点', () => {
    expect(mindMapNodeSchema.parse({ id, scopeId: id, parentId: null, title: '主题', note: '笔记', referenceEntryId: id, readOnly: false, deletedAt: null })).toMatchObject({ title: '主题', note: '笔记' });
  });

  it('拒绝空标题和额外字段', () => {
    expect(mindMapNodeSchema.safeParse({ id, scopeId: id, parentId: null, title: ' ', note: '', referenceEntryId: null, readOnly: false, deletedAt: null }).success).toBe(false);
    expect(mindMapActionSchema.safeParse({ type: 'renameNode', id, title: '新标题', extra: true }).success).toBe(false);
  });
});
