// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MindMapCanvas } from '../../src/renderer/components/mind-map-canvas';
import type { AssetState } from '../../src/shared/assets';

const state: NonNullable<AssetState['mindMap']> = {
  nodes: [
    { id: '11111111-1111-4111-8111-111111111111', scopeId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', parentId: null, title: '主题', note: '', referenceEntryId: null, readOnly: true, deletedAt: null },
    { id: '22222222-2222-4222-8222-222222222222', scopeId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', parentId: null, title: '笔记点', note: '旧笔记', referenceEntryId: null, readOnly: false, deletedAt: null },
  ], edges: [{ id: '33333333-3333-4333-8333-333333333333', scopeId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', sourceId: '11111111-1111-4111-8111-111111111111', targetId: '22222222-2222-4222-8222-222222222222', label: '关联', controlPoints: [], deletedAt: null }], layouts: [{ nodeId: '22222222-2222-4222-8222-222222222222', x: 220, y: 100, collapsed: false }], viewport: { x: 0, y: 0, zoom: 1 },
};

describe('思维导图画布', () => {
  afterEach(cleanup);
  it('显示节点和关联边，选中用户节点可保存笔记', async () => {
    const onAction = vi.fn(async () => true);
    render(<MindMapCanvas state={state} onAction={onAction} />);
    expect(screen.getByRole('application', { name: '导图画布' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '选择导图节点：笔记点' }));
    fireEvent.change(screen.getByRole('textbox', { name: '节点笔记' }), { target: { value: '新笔记' } });
    fireEvent.click(screen.getByRole('button', { name: '保存笔记' }));
    await waitFor(() => expect(onAction).toHaveBeenCalledWith({ type: 'updateMindMapNote', id: '22222222-2222-4222-8222-222222222222', note: '新笔记' }));
  });
  it('剧情投影显示为只读，不能提交笔记动作', () => {
    const onAction = vi.fn(async () => true);
    render(<MindMapCanvas state={state} onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: '选择导图节点：主题' }));
    expect(screen.getByRole('textbox', { name: '节点笔记' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '保存笔记' })).toBeDisabled();
    expect(onAction).not.toHaveBeenCalled();
  });
});
