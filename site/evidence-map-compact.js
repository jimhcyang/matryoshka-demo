// A reversible display projection. This never admits evidence or computes a score.
import {evidenceProofIdentity} from './evidence-outcomes.js?v=20261202-local1';
import {evidenceRoles} from './workbench-evidence-details.js?v=20261202-local1';

const rows = value => Array.isArray(value) ? value : [];
const validWeight = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;

function boundRoutes(graph, node) {
  const metadata = rows(graph.decisionBindings).filter(row => row.node_id === node.id && row.outcome === node.outcome);
  if (metadata.length !== 1) return [];
  const byId = new Map(graph.nodes.map(n => [n.id, n])), result = [];
  for (const [bindingOrder, binding] of metadata[0].bindings.entries()) {
    const paths = graph.paths.filter(path => path.id === binding.path_id);
    if (paths.length !== 1 || paths[0].candidate_or_atom_id !== node.ownerId || binding.owner_id !== node.ownerId) continue;
    const path = paths[0], source = byId.get(binding.source_id);
    if (!source?.citation || evidenceProofIdentity(source.citation) !== evidenceProofIdentity(binding.citation)) continue;
    const ends = graph.edges.filter(edge => edge.kind === 'SOURCE_DECISION_OUTCOME' && edge.target === node.id &&
      edge.source === binding.source_id && edge.ownerId === node.ownerId && edge.outcomeId === node.outcome.id &&
      rows(edge.pathIds).includes(path.id) && evidenceProofIdentity(edge.citation) === evidenceProofIdentity(binding.citation));
    if (ends.length !== 1) continue;
    const allowedFacts = new Set(node.outcome.task === 'redaction' ? rows(binding.fact_ids) :
      rows(binding.fact_ids).filter(id => id === node.outcome.fact_id));
    const nodes = new Set([node.id]), edges = new Set([ends[0].id]), facts = new Set(), pending = [source.id];
    while (pending.length) {
      const id = pending.pop(); if (nodes.has(id)) continue;
      const current = byId.get(id); if (!current) continue;
      if (current.type === 'fact' && !allowedFacts.has(current.atom?.id)) continue;
      nodes.add(id); if (current.type === 'fact') facts.add(id);
      for (const edge of graph.edges) {
        if (edge.target !== id || edge.kind === 'SOURCE_DECISION_OUTCOME' || !rows(edge.pathIds).includes(path.id)) continue;
        const parent = byId.get(edge.source);
        if (!parent || parent.type === 'outcome' || parent.type === 'fact' && !allowedFacts.has(parent.atom?.id)) continue;
        edges.add(edge.id); pending.push(edge.source);
      }
    }
    result.push({path, binding, outcome: node.outcome, terminal: ends[0], nodes, edges, facts,
      pathOrder: graph.paths.indexOf(path), bindingOrder});
  }
  return result;
}

export function recordedDecisionFactIds(graph) {
  const result = new Set();
  for (const node of graph.nodes.filter(n => n.type === 'outcome'))
    for (const route of boundRoutes(graph, node)) for (const id of route.facts) result.add(id);
  return result;
}

function suppliedWeight(route, callback) {
  let value;
  if (typeof callback === 'function') {
    value = callback({path: route.path, outcome: route.outcome, citation: route.binding.citation});
    return value == null ? {weight: null, status: 'MISSING_CALLBACK_WEIGHT'} :
      validWeight(value) ? {weight: value, status: 'CALLBACK'} : {weight: null, status: 'INVALID_CALLBACK_WEIGHT'};
  }
  value = route.path.contribution_weight;
  return value == null ? {weight: null, status: 'MISSING_WEIGHT'} :
    validWeight(value) ? {weight: value, status: 'PATH'} : {weight: null, status: 'INVALID_PATH_WEIGHT'};
}

export function compactEvidenceMap(graph, {contributionWeight} = {}) {
  const nodePaths = new Map(), edgePaths = new Map(), terminalRecords = new Map(), selections = [], holds = [];
  const retain = (map, id, path) => {if (!map.has(id)) map.set(id, new Set()); if (path) map.get(id).add(path);};
  for (const node of graph.nodes.filter(n => n.type === 'outcome')) {
    retain(nodePaths, node.id);
    const options = boundRoutes(graph, node).map(route => ({...route, ...suppliedWeight(route, contributionWeight)}));
    options.sort((a, b) => {
      if ((a.weight !== null) !== (b.weight !== null)) return a.weight !== null ? -1 : 1;
      if (a.weight !== null && a.weight !== b.weight) return a.weight > b.weight ? -1 : 1;
      return a.pathOrder - b.pathOrder || a.bindingOrder - b.bindingOrder;
    });
    const best = options[0];
    if (!best) {holds.push({outcome_id: node.outcome.id, reason: 'NO_EXACT_BOUND_COMPACT_ROUTE'}); continue;}
    for (const id of best.nodes) retain(nodePaths, id, best.path.id);
    for (const id of best.edges) retain(edgePaths, id, best.path.id);
    terminalRecords.set(best.terminal.id, best.binding);
    selections.push({outcome_id: node.outcome.id, node_id: node.id, owner_id: node.ownerId,
      path_id: best.path.id, citation: best.binding.citation, contribution_weight: best.weight,
      weight_status: best.status, eligible_bindings: options.length,
      selection_rule: best.weight === null ? 'DETERMINISTIC_NO_WEIGHT' : 'HIGHEST_RECORDED_CONTRIBUTION',
      tie_rule: 'RECORDED_PATH_ORDER_THEN_RECORDED_BINDING_ORDER'});
  }
  const paths = graph.paths.filter(path => selections.some(s => s.path_id === path.id));
  const nodes = graph.nodes.filter(node => nodePaths.has(node.id)).map(node => {
    const pathIds = node.pathIds.filter(id => nodePaths.get(node.id).has(id));
    const ownFacts = graph.nodes.filter(fact => fact.type === 'fact' && graph.edges.some(edge =>
      edge.source === fact.id && edge.target === node.id && edgePaths.has(edge.id)));
    const shortIds = new Set(ownFacts.map(fact => fact.shortId)), factIds = new Set(ownFacts.map(fact => fact.id));
    const recordedDirections = [...new Set(paths.filter(path => pathIds.includes(path.id)).map(path => path.direction).filter(Boolean))];
    return {...node, pathIds,
      ...(node.attributions ? {attributions: node.attributions.filter(id => shortIds.has(id))} : {}),
      ...(node.pageLookupAtoms ? {pageLookupAtoms: node.pageLookupAtoms.filter(id => shortIds.has(id))} : {}),
      ...(node.origins ? {origins: node.origins.filter(origin => pathIds.includes(origin.pathId)).map(origin =>
        ({...origin, factIds: rows(origin.factIds).filter(id => factIds.has(id))}))} : {}),
      ...(node.type !== 'fact' ? {recordedDirections, tones: evidenceRoles(recordedDirections).tones} : {})};
  });
  const edges = graph.edges.filter(edge => edgePaths.has(edge.id)).map(edge => ({...edge,
    pathIds: edge.pathIds.filter(id => edgePaths.get(edge.id).has(id)),
    ...(terminalRecords.has(edge.id) ? {record: terminalRecords.get(edge.id)} : {})}));
  return {...graph, nodes, edges, paths,
    compact: {selections, holds, recorded_paths: graph.paths.length, retained_paths: paths.length,
      hidden_nodes: graph.nodes.length - nodes.length, hidden_edges: graph.edges.length - edges.length}};
}
