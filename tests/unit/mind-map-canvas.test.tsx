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
  it('按照父子层级排列节点并显示层级连线', () => {
    const root = { ...state.nodes[0] }, child = { ...state.nodes[1], parentId: root.id };
    const { container } = render(<MindMapCanvas state={{ ...state, nodes: [root, child], edges: [], layouts: [] }} onAction={vi.fn(async () => true)} />);
    const rootButton = screen.getByRole('button', { name: '选择导图节点：主题' });
    const childButton = screen.getByRole('button', { name: '选择导图节点：笔记点' });
    expect(parseFloat(childButton.style.left)).toBeGreaterThan(parseFloat(rootButton.style.left));
    expect(container.querySelectorAll('.mind-map-hierarchy')).toHaveLength(1);
  });
  it('选择两个节点并保存关联箭头', async () => {
    const onAction = vi.fn(async () => true);
    render(<MindMapCanvas state={{ ...state, edges: [] }} onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: '选择导图节点：主题' }));
    fireEvent.click(screen.getByRole('button', { name: '设为关联起点' }));
    fireEvent.click(screen.getByRole('button', { name: '选择导图节点：笔记点' }));
    fireEvent.click(screen.getByRole('button', { name: '设为关联终点' }));
    fireEvent.change(screen.getByRole('textbox', { name: '关联名称' }), { target: { value: '伏笔关联' } });
    fireEvent.click(screen.getByRole('button', { name: '保存关联' }));
    await waitFor(() => expect(onAction).toHaveBeenCalledWith({ type: 'createMindMapEdge', sourceId: state.nodes[0].id, targetId: state.nodes[1].id, label: '伏笔关联', controlPoints: [] }));
  });
  it('已有关联提供删除操作', async () => {
    const onAction = vi.fn(async () => true);
    render(<MindMapCanvas state={state} onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: '删除关联：关联' }));
    await waitFor(() => expect(onAction).toHaveBeenCalledWith({ type: 'deleteMindMapEdge', id: state.edges[0].id }));
  });
  it('显示节点和关联边，选中用户节点可保存笔记', async () => {
    const onAction = vi.fn(async () => true);
    render(<MindMapCanvas state={state} onAction={onAction} editableProjectionIds={[state.nodes[0].id]} />);
    expect(screen.getByRole('application', { name: '导图画布' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '选择导图节点：笔记点' }));
    fireEvent.change(screen.getByRole('textbox', { name: '节点笔记' }), { target: { value: '新笔记' } });
    fireEvent.click(screen.getByRole('button', { name: '保存笔记' }));
    await waitFor(() => expect(onAction).toHaveBeenCalledWith({ type: 'updateMindMapNote', id: '22222222-2222-4222-8222-222222222222', note: '新笔记' }));
  });
  it('剧情投影的摘要可在导图中编辑并写回', async () => {
    const onAction = vi.fn(async () => true);
    render(<MindMapCanvas state={state} onAction={onAction} editableProjectionIds={[state.nodes[0].id]} />);
    fireEvent.click(screen.getByRole('button', { name: '选择导图节点：主题' }));
    fireEvent.change(screen.getByRole('textbox', { name: '节点笔记' }), { target: { value: '剧情摘要' } });
    fireEvent.click(screen.getByRole('button', { name: '保存笔记' }));
    await waitFor(() => expect(onAction).toHaveBeenCalledWith({ type: 'updateMindMapNote', id: state.nodes[0].id, note: '剧情摘要' }));
  });
  it('剧情投影可在导图中修改标题', async () => {
    const onAction = vi.fn(async () => true);
    render(<MindMapCanvas state={state} onAction={onAction} editableProjectionIds={[state.nodes[0].id]} />);
    fireEvent.change(screen.getByRole('textbox', { name: '节点标题' }), { target: { value: '新标题' } });
    fireEvent.click(screen.getByRole('button', { name: '保存标题' }));
    await waitFor(() => expect(onAction).toHaveBeenCalledWith({ type: 'renameMindMapNode', id: state.nodes[0].id, title: '新标题' }));
  });
  it('编辑笔记期间通知工作区存在未保存草稿', async () => {
    const onDirtyChange = vi.fn();
    render(<MindMapCanvas state={state} onAction={vi.fn(async () => true)} onDirtyChange={onDirtyChange} editableProjectionIds={[state.nodes[0].id]} />);
    fireEvent.change(screen.getByRole('textbox', { name: '节点笔记' }), { target: { value: '未保存' } });
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true));
    fireEvent.click(screen.getByRole('button', { name: '放弃笔记' }));
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));
  });
  it('缩放画布后保存视口，并限制缩放范围', async () => {
    const onAction = vi.fn(async () => true);
    render(<MindMapCanvas state={state} onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: '放大画布' }));
    await waitFor(() => expect(onAction).toHaveBeenCalledWith({ type: 'setMindMapViewport', x: 0, y: 0, zoom: 1.2 }));
    expect(screen.getByText('120%')).toBeVisible();
  });
  it('拖动普通节点时按照缩放比例保存坐标', async () => {
    const onAction = vi.fn(async () => true);
    render(<MindMapCanvas state={{ ...state, viewport: { x: 0, y: 0, zoom: 2 } }} onAction={onAction} />);
    const node = screen.getByRole('button', { name: '选择导图节点：笔记点' });
    fireEvent.mouseDown(node, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.mouseMove(window, { clientX: 110, clientY: 50 });
    fireEvent.mouseUp(window, { clientX: 110, clientY: 50 });
    await waitFor(() => expect(onAction).toHaveBeenCalledWith({ type: 'setMindMapLayout', nodeId: state.nodes[1].id, x: 270, y: 120, collapsed: false }));
  });
  it('拖动画布空白处保存平移视口', async () => {
    const onAction = vi.fn(async () => true);
    render(<MindMapCanvas state={state} onAction={onAction} />);
    const stage = screen.getByRole('application', { name: '导图画布' });
    fireEvent.mouseDown(stage, { button: 0, clientX: 10, clientY: 20 });
    fireEvent.mouseMove(window, { clientX: 50, clientY: 80 });
    fireEvent.mouseUp(window, { clientX: 50, clientY: 80 });
    await waitFor(() => expect(onAction).toHaveBeenCalledWith({ type: 'setMindMapViewport', x: 40, y: 60, zoom: 1 }));
  });
  it('保存画布位置失败后恢复原视口', async () => {
    const onAction = vi.fn(async () => false);
    render(<MindMapCanvas state={state} onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: '放大画布' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('画布视口保存失败');
    expect(screen.getByText('100%')).toBeVisible();
  });
  it('空白处微小移动不保存也不改变视口', () => {
    const onAction = vi.fn(async () => true);
    render(<MindMapCanvas state={state} onAction={onAction} />);
    const stage = screen.getByRole('application', { name: '导图画布' });
    fireEvent.mouseDown(stage, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.mouseMove(window, { clientX: 11, clientY: 10 });
    fireEvent.mouseUp(window, { clientX: 11, clientY: 10 });
    expect(stage.firstElementChild).toHaveStyle({ transform: 'translate(0px, 0px) scale(1)' });
    expect(onAction).not.toHaveBeenCalled();
  });
  it('拖动后再次点击节点仍可选择', async () => {
    const onAction = vi.fn(async () => true);
    render(<MindMapCanvas state={state} onAction={onAction} />);
    const node = screen.getByRole('button', { name: '选择导图节点：笔记点' });
    fireEvent.mouseDown(node, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.mouseMove(window, { clientX: 50, clientY: 50 });
    fireEvent.mouseUp(window, { clientX: 50, clientY: 50 });
    fireEvent.click(node);
    fireEvent.mouseDown(node, { button: 0, clientX: 50, clientY: 50 });
    fireEvent.mouseUp(window, { clientX: 50, clientY: 50 });
    fireEvent.click(node);
    expect(screen.getByRole('textbox', { name: '节点笔记' })).toHaveValue('旧笔记');
  });
  it('在节点外结束拖动后，下一次点击仍能选择节点', async () => {
    const onAction = vi.fn(async () => true);
    render(<MindMapCanvas state={state} onAction={onAction} />);
    const node = screen.getByRole('button', { name: '选择导图节点：笔记点' });
    fireEvent.mouseDown(node, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.mouseMove(window, { clientX: 50, clientY: 50 });
    fireEvent.mouseUp(window, { clientX: 50, clientY: 50 });
    await waitFor(() => expect(onAction).toHaveBeenCalled());
    fireEvent.mouseDown(node, { button: 0, clientX: 50, clientY: 50 });
    fireEvent.mouseUp(node, { clientX: 50, clientY: 50 });
    fireEvent.click(node);
    expect(screen.getByRole('textbox', { name: '节点笔记' })).toHaveValue('旧笔记');
  });
});
