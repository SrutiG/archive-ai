import { loadPage } from '../security/pageLimits';
import { findPhoto } from '../services/productPage/photo';

const photoOn = (shared: string, secure: string) =>
  findPhoto(
    loadPage(`<meta property="og:image:secure_url" content="${secure}"><meta property="og:image" content="${shared}">`),
    undefined,
    'https://shop.example/bag'
  );

it('takes the shared photo of a page, because the secure one can be the logo', () => {
  expect(photoOn('https://shop.example/bag.jpg', 'https://old-cdn.example/logo.png')).toBe('https://shop.example/bag.jpg');
});

it('takes the secure photo when the shared one is not secure', () => {
  expect(photoOn('http://shop.example/bag.jpg', 'https://shop.example/bag.jpg')).toBe('https://shop.example/bag.jpg');
});
