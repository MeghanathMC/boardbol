import type { CommandRule } from '../../core/types';

/** A node name as speech gives it: a single letter, "a" to "h". */
const NODE = '([a-h])';

export const graphRules: CommandRule[] = [
  {
    id: 'graph.dijkstra',
    patterns: [
      new RegExp(`\\b(?:shortest\\s+(?:path|distance|route)|dijkstra\\w*)\\b.*?\\bfrom\\s+${NODE}\\s+to\\s+${NODE}\\b`),
      // Hinglish: "a se f tak shortest path" ("tak" is dropped by the normaliser)
      new RegExp(`\\b${NODE}\\s+se\\s+${NODE}\\b.*\\b(?:shortest|dijkstra)`),
      new RegExp(`\\bfrom\\s+${NODE}\\s+to\\s+${NODE}\\b.*\\b(?:shortest|dijkstra)`),
    ],
    toIntent: (m) => ({ action: 'run', scene: 'graph', params: { algorithm: 'dijkstra', start: m[1], end: m[2] } }),
  },
  {
    id: 'graph.dijkstra.all',
    patterns: [new RegExp(`\\b(?:dijkstra\\w*|shortest\\s+(?:paths?|distances?))\\b.*?\\bfrom\\s+${NODE}\\b`)],
    toIntent: (m) => ({ action: 'run', scene: 'graph', params: { algorithm: 'dijkstra', start: m[1] } }),
  },
  {
    id: 'graph.bfs',
    patterns: [
      new RegExp(`\\b(?:bfs|breadth\\s+first(?:\\s+search)?)\\b.*?\\b(?:from|at)\\s+${NODE}\\b`),
      new RegExp(`\\b${NODE}\\s+se\\s+(?:bfs|breadth\\s+first)`),
    ],
    toIntent: (m) => ({ action: 'run', scene: 'graph', params: { algorithm: 'bfs', start: m[1] } }),
  },
  {
    id: 'graph.bfs.nostart',
    patterns: [/\b(?:bfs|breadth\s+first(?:\s+search)?)\b/],
    toIntent: () => ({ action: 'run', scene: 'graph', params: { algorithm: 'bfs', start: 'a' } }),
  },
  {
    id: 'graph.create',
    patterns: [/^(?=.*\b(?:make|create|draw|show|build|give|need|want|new)\b).*\b(?:graph|network)\b/],
    toIntent: () => ({ action: 'create', scene: 'graph', params: {} }),
  },
];
