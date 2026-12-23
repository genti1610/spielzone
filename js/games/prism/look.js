// Colours per world. Stones a..e, floor inside and outside the field, rails. The red ball is the only red thing.
export const LOOKS = [
  { floor: '#18ab9f', out: '#0e8f85', rail: '#fff1d6', line: '#7fe0d2', ink: '#073f3a', c: ['#ff8a35', '#ffcb2e', '#23a55c', '#f272ad', '#ffefd2'] },
  { floor: '#ffb6cb', out: '#f78fb0', rail: '#fffaf0', line: '#fff0f4', ink: '#6b1238', c: ['#ff7a30', '#ffc21c', '#12b3aa', '#a3327e', '#fff4de'] },
  { floor: '#f8c946', out: '#e9ab1c', rail: '#8f2f6f', line: '#fff0bd', ink: '#553300', trail: '#9b2f79', c: ['#f3692f', '#ffefcb', '#0fa097', '#9b2f79', '#3f9e4d'] },
  { floor: '#1b93c4', out: '#0f77a6', rail: '#ffe3b0', line: '#8edcf5', ink: '#06344b', c: ['#ff8250', '#ffd23f', '#35d3a4', '#ff8fc0', '#fff4dd'] },
  { floor: '#86306f', out: '#6a2057', rail: '#ffd34d', line: '#d98cc4', ink: '#33082a', c: ['#ff8a3a', '#ffd244', '#26c9bd', '#ff97c4', '#fff2da'] },
];
export const BALL = '#e8281c';
export const rgb = (hex) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];
