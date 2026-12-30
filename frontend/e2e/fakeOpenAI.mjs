import { createServer } from 'node:http';

/** Answers with one outfit, made of the three items that outfits.spec.ts adds, or with a one-pixel picture. */
const outfit = {
  items: [1, 2, 3],
  reason: 'Light on top and darker below.',
  tips: [{ about: [1], tip: 'Roll up the sleeves' }],
};

const answer = {
  choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify({ outfits: [outfit] }) } }],
};

const picture = {
  data: [{ b64_json: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' }],
};

createServer((request, response) => {
  request.resume();
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify(/\/images\/(generations|edits)$/.test(request.url) ? picture : answer));
}).listen(process.env.PORT);
