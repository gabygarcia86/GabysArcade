// Colors for the jacket, pants and gloves. accent is used for the panels sewn into them.
export const COLORS = [
  { id: 'crimson', name: 'Crimson', hex: '#c8141c', accent: '#1b1d22' }, { id: 'tangerine', name: 'Tangerine', hex: '#f2600c', accent: '#2a2c33' }, { id: 'sunbeam', name: 'Sunbeam', hex: '#f5b911', accent: '#24262c' },
  { id: 'lime', name: 'Lime', hex: '#8ac926', accent: '#1f2a24' }, { id: 'pine', name: 'Pine', hex: '#1c6b45', accent: '#e8e3d2' }, { id: 'teal', name: 'Teal', hex: '#0fa3a3', accent: '#10333b' },
  { id: 'glacier', name: 'Glacier', hex: '#58b8f0', accent: '#17324f' }, { id: 'cobalt', name: 'Cobalt', hex: '#1d4ed8', accent: '#f2f5fa' }, { id: 'violet', name: 'Violet', hex: '#6d3bd1', accent: '#1d1830' },
  { id: 'berry', name: 'Berry', hex: '#d42a7e', accent: '#2a1230' }, { id: 'sand', name: 'Sand', hex: '#c9ae82', accent: '#4a3b2a' }, { id: 'snow', name: 'Snow', hex: '#e9eef4', accent: '#8796a8' },
  { id: 'slate', name: 'Slate', hex: '#56616f', accent: '#22272e' }, { id: 'black', name: 'Black', hex: '#1a1c21', accent: '#3a3f49' },
];
export const colorOf = (id) => COLORS.find((c) => c.id === id) || COLORS[0];
