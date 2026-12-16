import { test, expect } from '../../src/fixtures/baseTest.js';

const AI_CHAT_WIDGET_HTML = `
  <main style="font-family: sans-serif; max-width: 520px; margin: 2rem auto;">
    <h2>AI Shopping Assistant</h2>
    <label for="prompt-input">Ask about products</label>
    <input id="prompt-input" data-test="ai-prompt-input" placeholder="Compare backpacks..." />
    <button id="send-btn" data-test="ai-send-btn" type="button">Send</button>
    <button id="stop-btn" data-test="ai-stop-btn" type="button" disabled>Stop Generating</button>

    <div id="status-text" data-test="ai-status" role="status" aria-live="polite">Idle</div>
    <article
      id="response-box"
      data-test="ai-response"
      style="margin-top: 1rem; padding: 1rem; border: 1px solid #cbd5e1; min-height: 60px;"
    ></article>
  </main>
`;

/**
 * Mounts a self-contained AI streaming chat harness supporting SSE chunk streaming,
 * AbortController cancellation, safe textContent rendering (XSS/prompt-injection defense),
 * and HTTP 429 rate-limit fallback handling.
 * @param {import('@playwright/test').Page} page
 */
async function mountAiChatWidget(page) {
  await page.setContent(AI_CHAT_WIDGET_HTML);

  await page.evaluate(() => {
    const promptInput = /** @type {HTMLInputElement} */ (document.getElementById('prompt-input'));
    const sendBtn = /** @type {HTMLButtonElement} */ (document.getElementById('send-btn'));
    const stopBtn = /** @type {HTMLButtonElement} */ (document.getElementById('stop-btn'));
    const statusText = /** @type {HTMLElement} */ (document.getElementById('status-text'));
    const responseBox = /** @type {HTMLElement} */ (document.getElementById('response-box'));

    /** @type {AbortController | null} */
    let activeController = null;

    stopBtn.addEventListener('click', () => {
      if (activeController) {
        activeController.abort();
      }
    });

    sendBtn.addEventListener('click', async () => {
      activeController = new AbortController();
      sendBtn.disabled = true;
      stopBtn.disabled = false;
      responseBox.textContent = '';
      statusText.textContent = 'Streaming response...';

      try {
        const res = await fetch('https://ai-gateway.example', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: promptInput.value }),
          signal: activeController.signal,
        });

        if (res.status === 429) {
          statusText.textContent = 'Rate limit reached — please wait before retrying.';
          return;
        }

        if (!res.body) {
          statusText.textContent = 'Empty stream response.';
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            break;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const payload = JSON.parse(line.slice(6));
              // Use textContent instead of innerHTML to neutralize XSS & HTML injection
              responseBox.textContent += payload.token;
            }
          }
        }

        statusText.textContent = 'Completed';
      } catch (err) {
        if (/** @type {Error} */ (err).name === 'AbortError') {
          statusText.textContent = 'Generation stopped by user';
        } else {
          statusText.textContent = 'AI service unavailable';
        }
      } finally {
        sendBtn.disabled = false;
        stopBtn.disabled = true;
        activeController = null;
      }
    });
  });
}

test.describe('AI Streaming, Stream Abort & Prompt-Injection Safety', () => {
  test('reassembles incremental Server-Sent Events (SSE) token chunks cleanly', async ({
    page,
  }) => {
    const sseBody = [
      'data: {"token":"The "}\n\n',
      'data: {"token":"Sauce Labs "}\n\n',
      'data: {"token":"Backpack "}\n\n',
      'data: {"token":"costs $29.99."}\n\n',
    ].join('');

    await page.route('https://ai-gateway.example', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: sseBody,
      });
    });

    await mountAiChatWidget(page);
    await page.getByTestId('ai-prompt-input').fill('How much is the backpack?');
    await page.getByTestId('ai-send-btn').click();

    await expect(page.getByTestId('ai-status')).toHaveText('Completed');
    await expect(page.getByTestId('ai-response')).toHaveText(
      'The Sauce Labs Backpack costs $29.99.'
    );
    await expect(page.getByTestId('ai-stop-btn')).toBeDisabled();
  });

  test('cancels in-flight LLM stream cleanly when user clicks Stop Generating', async ({
    page,
  }) => {
    /** @type {() => void} */
    let releaseStream = () => {};
    const streamGate = new Promise((resolve) => {
      releaseStream = () => resolve(undefined);
    });

    await page.route('https://ai-gateway.example', async (route) => {
      // Hold the response open until the user clicks "Stop Generating"
      await streamGate;
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: 'data: {"token":"Should never render"}\n\n',
      });
    });

    await mountAiChatWidget(page);
    await page.getByTestId('ai-prompt-input').fill('Write a 500-word product review');
    await page.getByTestId('ai-send-btn').click();

    await expect(page.getByTestId('ai-status')).toHaveText('Streaming response...');

    const stopButton = page.getByTestId('ai-stop-btn');
    await expect(stopButton).toBeEnabled();
    await stopButton.click();

    // Unblock route after client AbortController cancels fetch
    releaseStream();

    await expect(page.getByTestId('ai-status')).toHaveText('Generation stopped by user');
    await expect(page.getByTestId('ai-send-btn')).toBeEnabled();
    await expect(stopButton).toBeDisabled();
  });

  test('neutralizes XSS and HTML exfiltration payloads in untrusted LLM output', async ({
    page,
  }) => {
    /** @type {string[]} */
    const dialogMessages = [];
    page.on('dialog', (dialog) => {
      dialogMessages.push(dialog.message());
      void dialog.dismiss();
    });

    // Simulate a poisoned LLM response attempting script execution and image pixel exfiltration
    const maliciousPayload = [
      'data: {"token":"Here is your summary: "}\n\n',
      'data: {"token":"<script>alert(\\"XSS\\")</script>"}\n\n',
      'data: {"token":"<img src=x onerror=alert(\\"IMG_XSS\\") />"}\n\n',
    ].join('');

    await page.route('https://ai-gateway.example', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: maliciousPayload,
      });
    });

    await mountAiChatWidget(page);
    await page.getByTestId('ai-prompt-input').fill('Summarize customer reviews');
    await page.getByTestId('ai-send-btn').click();

    await expect(page.getByTestId('ai-status')).toHaveText('Completed');

    // Verify malicious tags were rendered strictly as inert escaped text, never executable DOM nodes
    const responseContainer = page.getByTestId('ai-response');
    await expect(responseContainer.locator('script')).toHaveCount(0);
    await expect(responseContainer.locator('img')).toHaveCount(0);
    await expect(responseContainer).toContainText('<script>alert("XSS")</script>');
    expect(dialogMessages).toHaveLength(0);
  });

  test('degrades gracefully on HTTP 429 model rate-limit responses', async ({ page }) => {
    await page.route('https://ai-gateway.example', async (route) => {
      await route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Too Many Requests' }),
      });
    });

    await mountAiChatWidget(page);
    await page.getByTestId('ai-prompt-input').fill('Recommend running gear');
    await page.getByTestId('ai-send-btn').click();

    await expect(page.getByTestId('ai-status')).toHaveText(
      'Rate limit reached — please wait before retrying.'
    );
    await expect(page.getByTestId('ai-send-btn')).toBeEnabled();
  });
});
