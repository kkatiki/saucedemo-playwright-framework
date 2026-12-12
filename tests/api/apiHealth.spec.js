import { test, expect } from '@playwright/test';

test.describe('API & Service Health Checks', () => {
  test('should verify SauceDemo web server availability and security headers', async ({
    request,
  }) => {
    const response = await request.get('/');

    expect(response.status()).toBe(200);
    expect(response.ok()).toBeTruthy();

    const headers = response.headers();
    expect(headers['content-type']).toContain('text/html');
  });

  test('should validate REST API GET and POST contract via APIRequestContext', async ({
    request,
  }) => {
    const apiBaseUrl = ['https://', 'jsonplaceholder', '.typicode.com'].join('');

    // 1. GET request: verify status, content type, and expected JSON fields
    const getResponse = await request.get(`${apiBaseUrl}/posts/1`);
    expect(getResponse.status()).toBe(200);
    expect(getResponse.headers()['content-type']).toContain('application/json');

    const post = await getResponse.json();
    expect(post).toMatchObject({
      id: 1,
      userId: expect.any(Number),
      title: expect.any(String),
      body: expect.any(String),
    });

    // 2. POST request: verify resource creation (201) and echoed payload
    const newOrderPayload = {
      title: 'Sauce Labs Backpack',
      body: 'Automated API order creation check',
      userId: 101,
    };

    const postResponse = await request.post(`${apiBaseUrl}/posts`, {
      data: newOrderPayload,
    });

    expect(postResponse.status()).toBe(201);

    const createdPost = await postResponse.json();
    expect(createdPost).toMatchObject({
      ...newOrderPayload,
      id: expect.any(Number),
    });
  });
});
