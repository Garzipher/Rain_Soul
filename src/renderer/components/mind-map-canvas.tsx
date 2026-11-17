import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import type { AssetAction, AssetState } from '../../shared/assets';
import type { MindMapNode } from '../../shared/mind-map';
import './mind-map-canvas.css';

export interface MindMapCanvasProps {
  state: NonNullable<AssetState['mindMap']>;
  busy?: boolean;
  onAction: (action: AssetAction) => Promise<boolean>;
  onSelectNode?: (id: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  editableProjectionIds?: readonly string[];
  initialSelectedId?: string;
}

function defaultPositions(nodes: MindMapNode[]) {
  const result = new Map<string, { left: number; top: number }>();
  const children = new Map<string | null, MindMapNode[]>();
  const ids = new Set(nodes.map(node => node.id));
  for (const node of nodes) {
    const parent = node.parentId && ids.has(node.parentId) ? node.parentId : null;
    children.set(parent, [...children.get(parent) ?? [], node]);
  }
  let row = 0;
  function visit(node: MindMapNode, depth: number) {
    if (result.has(node.id)) return;
    result.set(node.id, { left: 32 + depth * 220, top: 28 + row++ * 116 });
    for (const child of children.get(node.id) ?? []) visit(child, depth + 1);
  }
  for (const root of children.get(null) ?? []) visit(root, 0);
  for (const node of nodes) visit(node, 0);
  return result;
}

export function MindMapCanvas({ state, busy = false, onAction, onSelectNode, onDirtyChange, editableProjectionIds = [], initialSelectedId }: MindMapCanvasProps) {
  const [selectedId, setSelectedId] = useState(initialSelectedId ?? state.nodes.find(node => !node.deletedAt)?.id ?? '');
  const [note, setNote] = useState('');
  const [dirty, setDirty] = useState(false);
  const [title, setTitle] = useState('');
  const [titleDirty, setTitleDirty] = useState(false);
  const [edgeSource, setEdgeSource] = useState<string | null>(null);
  const [edgeTarget, setEdgeTarget] = useState<string | null>(null);
  const [edgeLabel, setEdgeLabel] = useState('');
  const [error, setError] = useState('');
  const [viewport, setViewport] = useState(state.viewport);
  const [moving, setMoving] = useState<{ id: string; left: number; top: number } | null>(null);
  const dragCleanup = useRef<(() => void) | null>(null);
  const suppressClick = useRef(false);
  useEffect(() => () => dragCleanup.current?.(), []);
  useEffect(() => { onDirtyChange?.(dirty || titleDirty); }, [dirty, titleDirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  useEffect(() => { setViewport(state.viewport); }, [state.viewport]);
  const layouts = useMemo(() => new Map(state.layouts.map(layout => [layout.nodeId, layout])), [state.layouts]);
  const nodes = state.nodes.filter(node => !node.deletedAt);
  const selected = nodes.find(node => node.id === selectedId) ?? nodes[0];
  const editable = selected && (!selected.readOnly || editableProjectionIds.includes(selected.id));
  const defaults = defaultPositions(nodes);
  const positions = new Map(nodes.map(node => {
    const layout = layouts.get(node.id);
    return [node.id, moving?.id === node.id ? moving : layout ? { left: layout.x, top: layout.y } : defaults.get(node.id)!];
  }));
  async function saveView(next: typeof viewport) {
    const previous = viewport;
    setViewport(next); setError('');
    try { if (!await onAction({ type: 'setMindMapViewport', ...next })) { setViewport(previous); setError('画布视口保存失败。'); } }
    catch (reason) { setViewport(previous); setError(reason instanceof Error ? reason.message : '画布视口保存失败。'); }
  }
  function startDrag(event: ReactMouseEvent, node?: MindMapNode) {
    if (node) { event.stopPropagation(); suppressClick.current = false; }
    if (busy || event.button !== 0 || (node?.readOnly ?? false)) return;
    event.preventDefault(); event.stopPropagation();
    const startX = event.clientX, startY = event.clientY, origin = node ? positions.get(node.id)! : { left: 0, top: 0 };
    let dx = 0, dy = 0;
    const move = (e: MouseEvent) => {
      dx = e.clientX - startX; dy = e.clientY - startY;
      if (node) setMoving({ id: node.id, left: origin.left + dx / viewport.zoom, top: origin.top + dy / viewport.zoom });
      else setViewport({ ...viewport, x: viewport.x + dx, y: viewport.y + dy });
    };
    const cleanup = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', end); dragCleanup.current = null; };
    const end = () => {
      cleanup();
      if (Math.abs(dx) + Math.abs(dy) < 3) { setMoving(null); if (!node) setViewport(viewport); return; }
      if (!node) { void saveView({ ...viewport, x: viewport.x + dx, y: viewport.y + dy }); return; }
      suppressClick.current = true;
      const next = { type: 'setMindMapLayout' as const, nodeId: node.id, x: origin.left + dx / viewport.zoom, y: origin.top + dy / viewport.zoom, collapsed: layouts.get(node.id)?.collapsed ?? false };
      void onAction(next).then(ok => { if (!ok) setError('节点位置保存失败。'); }).catch(reason => setError(reason instanceof Error ? reason.message : '节点位置保存失败。')).finally(() => setMoving(null));
    };
    dragCleanup.current?.(); dragCleanup.current = cleanup;
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', end);
  }
  async function saveNote() {
    if (!selected || !editable || !dirty) return;
    setError('');
    try {
      if (await onAction({ type: 'updateMindMapNote', id: selected.id, note })) setDirty(false);
    } catch (reason) { setError(reason instanceof Error ? reason.message : '导图笔记保存失败，输入已保留。'); }
  }
  async function saveTitle() {
    if (!selected || !editable || !titleDirty || !title.trim()) return;
    setError('');
    try { if (await onAction({ type: 'renameMindMapNode', id: selected.id, title: title.trim() })) setTitleDirty(false); }
    catch (reason) { setError(reason instanceof Error ? reason.message : '节点标题保存失败，输入已保留。'); }
  }
  async function saveEdge() {
    if (!edgeSource || !edgeTarget || edgeSource === edgeTarget || !edgeLabel.trim()) return;
    setError('');
    try { if (await onAction({ type: 'createMindMapEdge', sourceId: edgeSource, targetId: edgeTarget, label: edgeLabel.trim(), controlPoints: [] })) { setEdgeSource(null); setEdgeTarget(null); setEdgeLabel(''); } }
    catch (reason) { setError(reason instanceof Error ? reason.message : '关联保存失败，输入已保留。'); }
  }
  function selectNode(id: string) {
    if (dirty || titleDirty) { setError('请先保存或放弃当前更改。'); return; }
    const next = nodes.find(node => node.id === id);
    setSelectedId(id); setNote(next?.note ?? ''); setError(''); onSelectNode?.(id);
  }
  return <section className="mind-map-canvas" aria-label="思维导图">
    <div className="mind-map-toolbar">
      <span aria-live="polite">{nodes.length ? `节点 ${nodes.length}` : '尚无导图节点'}</span>
      <button type="button" className="secondary" title="缩小画布" aria-label="缩小画布" disabled={busy || viewport.zoom <= 0.1} onClick={() => void saveView({ ...viewport, zoom: Math.max(0.1, Math.round((viewport.zoom - 0.2) * 10) / 10) })}>−</button>
      <output aria-label="画布缩放比例">{Math.round(viewport.zoom * 100)}%</output>
      <button type="button" className="secondary" title="放大画布" aria-label="放大画布" disabled={busy || viewport.zoom >= 4} onClick={() => void saveView({ ...viewport, zoom: Math.min(4, Math.round((viewport.zoom + 0.2) * 10) / 10) })}>+</button>
      <button type="button" className="secondary" disabled={busy || !editable || !dirty} onClick={() => void saveNote()}>保存笔记</button>
      <button type="button" className="secondary" disabled={busy || !dirty} onClick={() => { setNote(selected?.note ?? ''); setDirty(false); setError(''); }}>放弃笔记</button>
      <button type="button" className={`secondary${edgeSource === selected?.id ? ' active' : ''}`} disabled={busy || !selected} onClick={() => setEdgeSource(selected?.id ?? null)}>设为关联起点</button>
      <button type="button" className={`secondary${edgeTarget === selected?.id ? ' active' : ''}`} disabled={busy || !selected} onClick={() => setEdgeTarget(selected?.id ?? null)}>设为关联终点</button>
    </div>
    {error && <p className="mind-map-error" role="alert">{error}</p>}
    <div className="mind-map-stage" role="application" aria-label="导图画布" onMouseDown={event => startDrag(event)}>
      <div className="mind-map-world" style={{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})` }}>
      <svg className="mind-map-edges" aria-hidden="true">
        {nodes.map(node => {
          const parent = node.parentId ? positions.get(node.parentId) : undefined, child = positions.get(node.id);
          if (!parent || !child) return null;
          return <line className="mind-map-hierarchy" key={`parent-${node.id}`} x1={parent.left + 152} y1={parent.top + 28} x2={child.left} y2={child.top + 28} />;
        })}
        {state.edges.filter(edge => !edge.deletedAt).map(edge => {
          const source = positions.get(edge.sourceId), target = positions.get(edge.targetId);
          if (!source || !target) return null;
          return <line key={edge.id} className="mind-map-relation" x1={source.left + 76} y1={source.top + 28} x2={target.left + 76} y2={target.top + 28} />;
        })}
      </svg>
      {nodes.map(node => {
        const position = positions.get(node.id)!;
        return <button type="button" key={node.id} className={`mind-map-node${selected?.id === node.id ? ' selected' : ''}${node.readOnly ? ' readonly' : ''}`} style={{ left: position.left, top: position.top }} aria-label={`选择导图节点：${node.title}`} aria-current={selected?.id === node.id ? 'true' : undefined} onMouseDown={event => startDrag(event, node)} onClick={() => { if (suppressClick.current) { suppressClick.current = false; return; } selectNode(node.id); }}>{node.title}</button>;
      })}
      </div>
    </div>
    {edgeSource && edgeTarget && <form className="mind-map-edge-form" onSubmit={event => { event.preventDefault(); void saveEdge(); }}><label>关联名称<input aria-label="关联名称" value={edgeLabel} onChange={event => setEdgeLabel(event.target.value)} disabled={busy} /></label><button type="submit" className="secondary" disabled={busy || !edgeLabel.trim() || edgeSource === edgeTarget}>保存关联</button><button type="button" className="secondary" disabled={busy} onClick={() => { setEdgeSource(null); setEdgeTarget(null); setEdgeLabel(''); }}>取消关联</button></form>}
    {selected && <aside className="mind-map-note" aria-label="节点笔记"><label>节点标题<input aria-label="节点标题" value={titleDirty ? title : selected.title} disabled={busy || !editable} onChange={event => { setTitle(event.target.value); setTitleDirty(true); }} /></label><button type="button" className="secondary" disabled={busy || !editable || !titleDirty || !title.trim()} onClick={() => void saveTitle()}>保存标题</button><button type="button" className="secondary" disabled={busy || !titleDirty} onClick={() => { setTitleDirty(false); setError(''); }}>放弃标题</button><p>{editableProjectionIds.includes(selected.id) ? '剧情摘要' : '节点笔记'}</p><textarea aria-label="节点笔记" value={dirty ? note : selected.note} disabled={busy || !editable} onChange={event => { setNote(event.target.value); setDirty(true); }} /></aside>}
    {state.edges.filter(edge => !edge.deletedAt).map(edge => <button key={`delete-${edge.id}`} type="button" className="mind-map-edge-delete" aria-label={`删除关联：${edge.label || '未命名'}`} disabled={busy} onClick={() => void onAction({ type: 'deleteMindMapEdge', id: edge.id })}>删除关联：{edge.label || '未命名'}</button>)}
  </section>;
}
