# Test Run Summary

- Status: interrupted
- Total: 3
- Passed: 0
- Failed: 2
- Skipped: 0
- Timed Out: 0
- Interrupted: 1
- Retried Passed: 0

## Report Paths

- HTML: `reports/html-report/index.html`
- Allure Results: `allure-results`
- Allure HTML: `allure-report/index.html`
- JUnit: `test-results/junit.xml`
- JSON: `test-results/test-results.json`

## Failed Tests

-  > chromium > form\kaj.spec.ts > test
  - Error: Error: locator.click: Target page, context or browser has been closed
Call log:
[2m  - waiting for getByRole('button', { name: 'सत्यापित करें' })[22m
[2m    - locator resolved to <input disabled type="submit" value="सत्यापित करें" data-epic-disabled="1" class="btn btn-saffron" id="MainContent_btnVerifyCaptcha" name="ctl00$MainContent$btnVerifyCaptcha"/>[22m
[2m  - attempting click action[22m
[2m    2 × waiting for element to be visible, enabled and stable[22m
[2m      - element is not enabled[22m
[2m    - retrying click action[22m
[2m    - waiting 20ms[22m
[2m    2 × waiting for element to be visible, enabled and stable[22m
[2m      - element is not enabled[22m
[2m    - retrying click action[22m
[2m      - waiting 100ms[22m
[2m    3 × waiting for element to be visible, enabled and stable[22m
[2m      - element is not enabled[22m
[2m    - retrying click action[22m
[2m      - waiting 500ms[22m
[2m    - waiting for element to be visible, enabled and stable[22m
[2m    - element is not stable[22m
[2m  9 × retrying click action[22m
[2m      - waiting 500ms[22m
[2m      - waiting for element to be visible, enabled and stable[22m
[2m      - element is not enabled[22m
[2m  - retrying click action[22m
[2m    - waiting 500ms[22m
[2m    - waiting for element to be visible, enabled and stable[22m
[2m    - element is not stable[22m
[2m  4 × retrying click action[22m
[2m      - waiting 500ms[22m
[2m      - waiting for element to be visible, enabled and stable[22m
[2m      - element is not enabled[22m
[2m  - retrying click action[22m
[2m    - waiting 500ms[22m

  - Attachments: E:\Automation Project\WebWish 2\test-results\form-kaj-test-chromium\video.webm, E:\Automation Project\WebWish 2\test-results\form-kaj-test-chromium\error-context.md
-  > chromium > form\kaj.spec.ts > test
  - Error: TimeoutError: locator.click: Timeout 10000ms exceeded.
Call log:
[2m  - waiting for getByRole('button', { name: 'सत्यापित करें' })[22m
[2m    - locator resolved to <input disabled type="submit" value="सत्यापित करें" data-epic-disabled="1" class="btn btn-saffron" id="MainContent_btnVerifyCaptcha" name="ctl00$MainContent$btnVerifyCaptcha"/>[22m
[2m  - attempting click action[22m
[2m    2 × waiting for element to be visible, enabled and stable[22m
[2m      - element is not enabled[22m
[2m    - retrying click action[22m
[2m    - waiting 20ms[22m
[2m    2 × waiting for element to be visible, enabled and stable[22m
[2m      - element is not enabled[22m
[2m    - retrying click action[22m
[2m      - waiting 100ms[22m
[2m    19 × waiting for element to be visible, enabled and stable[22m
[2m       - element is not enabled[22m
[2m     - retrying click action[22m
[2m       - waiting 500ms[22m

  - Attachments: E:\Automation Project\WebWish 2\test-results\form-kaj-test-chromium-repeat1\test-failed-1.png, E:\Automation Project\WebWish 2\test-results\form-kaj-test-chromium-repeat1\video.webm, E:\Automation Project\WebWish 2\test-results\form-kaj-test-chromium-repeat1\error-context.md
