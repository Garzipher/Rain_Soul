// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LearningMindMap } from '../../src/renderer/components/learning-mind-map';

afterEach(cleanup);
it('学习笔记可建立多层节点并在目录和导图之间切换', async () => {
  const onAction = vi.fn(async () => true);
  const state = { nodes: [{ id: 'root', scopeId: 'course', parentId: null, title: '第一章', note: '学习笔记', referenceEntryId: null, readOnly: false, deletedAt: null }], edges: [], layouts: [], viewport: { x: 0, y: 0, zoom: 1 } };
  render(<LearningMindMap state={state} busy={false} onAction={onAction} />);
  fireEvent.change(screen.getByLabelText('上级学习节点'), { target: { value: 'root' } });
  fireEvent.change(screen.getByLabelText('学习节点名称'), { target: { value: '内容点' } });
  fireEvent.click(screen.getByRole('button', { name: '新增学习节点' }));
  await waitFor(() => expect(onAction).toHaveBeenCalledWith({ type: 'createMindMapNode', parentId: 'root', title: '内容点' }));
  fireEvent.click(screen.getByRole('button', { name: '导图视图' }));
  expect(screen.getByRole('application', { name: '导图画布' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '选择导图节点：第一章' })).toBeInTheDocument();
});

it('目录与导图显示同一教材章节，教材标题和内容只读', () => {
  const state = { nodes: [
    { id: 'volume', scopeId: 'course', parentId: null, title: '课程卷', note: '', referenceEntryId: null, readOnly: true, deletedAt: null },
    { id: 'chapter', scopeId: 'course', parentId: 'volume', title: '课程章', note: '', referenceEntryId: null, readOnly: true, deletedAt: null },
  ], edges: [], layouts: [], viewport: { x: 0, y: 0, zoom: 1 } };
  render(<LearningMindMap state={state} busy={false} onAction={vi.fn(async () => true)} />);
  fireEvent.click(screen.getByRole('button', { name: '课程章' }));
  fireEvent.click(screen.getByRole('button', { name: '导图视图' }));
  expect(screen.getByRole('button', { name: '选择导图节点：课程章' })).toHaveAttribute('aria-current', 'true');
  expect(screen.getByRole('textbox', { name: '节点标题' })).toBeDisabled();
  expect(screen.getByRole('textbox', { name: '节点笔记' })).toBeDisabled();
});

it('目录中可以编辑用户笔记，未保存时不能切换视图', async () => {
  const node = { id: 'note', scopeId: 'course', parentId: null, title: '内容点', note: '原笔记', referenceEntryId: null, readOnly: false, deletedAt: null };
  const onAction = vi.fn(async () => true);
  render(<LearningMindMap state={{ nodes: [node], edges: [], layouts: [], viewport: { x: 0, y: 0, zoom: 1 } }} busy={false} onAction={onAction} />);
  fireEvent.change(screen.getByRole('textbox', { name: '学习笔记内容' }), { target: { value: '新的理解' } });
  expect(screen.getByRole('button', { name: '导图视图' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '保存学习笔记' }));
  await waitFor(() => expect(onAction).toHaveBeenCalledWith({ type: 'updateMindMapNote', id: node.id, note: '新的理解' }));
});
