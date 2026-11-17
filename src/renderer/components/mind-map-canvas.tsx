import { useMemo, useState } from 'react';
import type { AssetAction, AssetState } from '../../shared/assets';
import type { MindMapNode } from '../../shared/mind-map';
import './mind-map-canvas.css';

export interface MindMapCanvasProps {
  state: NonNullable<AssetState['mindMap']>;
  busy?: boolean;
  onAction: (action: AssetAction) => Promise<boolean>;
  onSelectNode?: (id: string) => void;
}

function nodePosition(node: MindMapNode, index: number, layout: NonNullable<AssetState['mindMap']>['layouts'][number] | undefined) {
  if (layout) return { left: layout.x, top: layout.y };
  return { left: 32 + (index % 3) * 220, top: 28 + Math.floor(index / 3) * 116 };
}

export function MindMapCanvas({ state, busy = false, onAction, onSelectNode }: MindMapCanvasProps) {
  const [selectedId, setSelectedId] = useState(state.nodes.find(node => !node.deletedAt)?.id ?? '');
  const [note, setNote] = useState('');
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const layouts = useMemo(() => new Map(state.layouts.map(layout => [layout.nodeId, layout])), [state.layouts]);
  const nodes = state.nodes.filter(node => !node.deletedAt);
  const selected = nodes.find(node => node.id === selectedId) ?? nodes[0];
  const positions = new Map(nodes.map((node, index) => [node.id, nodePosition(node, index, layouts.get(node.id))]));
  async function saveNote() {
    if (!selected || selected.readOnly || !dirty) return;
    setError('');
    try {
      if (await onAction({ type: 'updateMindMapNote', id: selected.id, note })) setDirty(false);
    } catch (reason) { setError(reason instanceof Error ? reason.message : '导图笔记保存失败，输入已保留。'); }
  }
  function selectNode(id: string) {
    if (dirty) { setError('请先保存或放弃当前笔记。'); return; }
    const next = nodes.find(node => node.id === id);
    setSelectedId(id); setNote(next?.note ?? ''); setError(''); onSelectNode?.(id);
  }
  return <section className="mind-map-canvas" aria-label="思维导图">
    <div className="mind-map-toolbar">
      <span aria-live="polite">{nodes.length ? `节点 ${nodes.length}` : '尚无导图节点'}</span>
      <button type="button" className="secondary" disabled={busy || !selected || selected.readOnly || !dirty} onClick={() => void saveNote()}>保存笔记</button>
      <button type="button" className="secondary" disabled={busy || !dirty} onClick={() => { setNote(selected?.note ?? ''); setDirty(false); setError(''); }}>放弃笔记</button>
    </div>
    {error && <p className="mind-map-error" role="alert">{error}</p>}
    <div className="mind-map-stage" role="application" aria-label="导图画布">
      <svg className="mind-map-edges" aria-hidden="true">
        {state.edges.filter(edge => !edge.deletedAt).map(edge => {
          const source = positions.get(edge.sourceId), target = positions.get(edge.targetId);
          if (!source || !target) return null;
          return <line key={edge.id} x1={source.left + 76} y1={source.top + 28} x2={target.left + 76} y2={target.top + 28} />;
        })}
      </svg>
      {nodes.map((node, index) => {
        const position = nodePosition(node, index, layouts.get(node.id));
        return <button type="button" key={node.id} className={`mind-map-node${selected?.id === node.id ? ' selected' : ''}${node.readOnly ? ' readonly' : ''}`} style={{ left: position.left, top: position.top }} aria-label={`选择导图节点：${node.title}`} aria-current={selected?.id === node.id ? 'true' : undefined} onClick={() => selectNode(node.id)}>{node.title}</button>;
      })}
    </div>
    {selected && <aside className="mind-map-note" aria-label="节点笔记"><h3>{selected.title}</h3><p>{selected.readOnly ? '剧情投影节点请在目录详情中编辑。' : '节点笔记'}</p><textarea aria-label="节点笔记" value={dirty ? note : selected.note} disabled={busy || selected.readOnly} onChange={event => { setNote(event.target.value); setDirty(true); }} /></aside>}
  </section>;
}
