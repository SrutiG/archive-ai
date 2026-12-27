import { createServer } from 'node:http';

/** Answers every AI request with one outfit, made of the three items that outfits.spec.ts adds. */
const outfit = {
  items: [1, 2, 3],
  reason: 'Light on top and darker below.',
  tips: ['Roll up the sleeves'],
};

const answer = {
  choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify({ outfits: [outfit] }) } }],
};

createServer((request, response) => {
  request.resume();
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify(answer));
}).listen(process.env.PORT);
