import { test, expect } from '@playwright/test'

const TEST_EMAIL = `e2e_${Date.now()}@test.com`
const TEST_PASSWORD = 'TestPass123!'
const API_URL = 'http://127.0.0.1:8000/api/v1'

test.describe('Authentication Flow', () => {

  test('redirects unauthenticated user to /login', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/login/)
    await expect(page.getByText('Welcome to EmpowerX')).toBeVisible()
  })

  test('register a new user', async ({ page }) => {
    await page.goto('/register')
    await expect(page.getByText('Create an Account')).toBeVisible()

    await page.fill('input[type="email"]', TEST_EMAIL)
    await page.fill('input[type="password"]', TEST_PASSWORD)
    await page.click('button:has-text("Register")')

    await expect(page).toHaveURL(/\/login/, { timeout: 15000 })
    await expect(page.getByText('Welcome to EmpowerX')).toBeVisible()
  })

  test('login and access protected dashboard', async ({ page }) => {
    const errors = []
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text()}`)
    })
    page.on('pageerror', err => errors.push(`PAGE: ${err.message}`))

    await page.goto('/login')
    await page.fill('input[type="email"]', TEST_EMAIL)
    await page.fill('input[type="password"]', TEST_PASSWORD)
    await page.click('button:has-text("Sign In")')

    await page.waitForTimeout(3000)
    if (errors.length > 0) {
      console.log('ERRORS:', errors.join('\n'))
    }
    const url = page.url()
    console.log(`URL after login: ${url}`)

    await expect(page).toHaveURL('/', { timeout: 15000 })
    await expect(page.getByRole('link', { name: 'Live Translation' })).toBeVisible()
  })

  test('logout clears auth and redirects to login', async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[type="email"]', TEST_EMAIL)
    await page.fill('input[type="password"]', TEST_PASSWORD)
    await page.click('button:has-text("Sign In")')
    await expect(page).toHaveURL('/', { timeout: 15000 })

    await page.click('button:has-text("Sign Out")')
    await expect(page).toHaveURL(/\/login/)
    await expect(page.getByText('Welcome to EmpowerX')).toBeVisible()
    await page.goto('/')
    await expect(page).toHaveURL(/\/login/)
  })

  test('times out inactive sessions and returns users to login', async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[type="email"]', TEST_EMAIL)
    await page.fill('input[type="password"]', TEST_PASSWORD)
    await page.click('button:has-text("Sign In")')
    await expect(page).toHaveURL('/', { timeout: 15000 })

    await page.evaluate(() => {
      window.localStorage.setItem('empowerx-session-timeout-ms', '1000')
    })
    await page.reload()
    await page.waitForTimeout(1800)

    await expect(page).toHaveURL(/\/login/, { timeout: 5000 })
    await expect(page.getByText('Welcome to EmpowerX')).toBeVisible()
  })

  test('shows error on wrong credentials', async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[type="email"]', 'wrong@test.com')
    await page.fill('input[type="password"]', 'wrongpass')
    await page.click('button:has-text("Sign In")')
    await expect(page.getByText('Invalid email or password')).toBeVisible({ timeout: 10000 })
  })

  test('navigates protected routes when authenticated', async ({ page }) => {
    await page.goto('/login')
    await page.fill('input[type="email"]', TEST_EMAIL)
    await page.fill('input[type="password"]', TEST_PASSWORD)
    await page.click('button:has-text("Sign In")')
    await expect(page).toHaveURL('/', { timeout: 15000 })

    await page.getByRole('link', { name: 'Discover Me' }).click()
    await expect(page).toHaveURL(/\/discover/)
    await page.getByRole('link', { name: 'Speech to Text' }).click()
    await expect(page).toHaveURL(/\/speech/)
    await page.getByRole('link', { name: 'Session History' }).click()
    await expect(page).toHaveURL(/\/history/)
    await page.getByRole('link', { name: 'Settings' }).click()
    await expect(page).toHaveURL(/\/settings/)
  })

  test('register duplicate email shows error', async ({ page }) => {
    await page.goto('/register')
    await page.fill('input[type="email"]', TEST_EMAIL)
    await page.fill('input[type="password"]', TEST_PASSWORD)
    await page.click('button:has-text("Register")')
    await expect(page.getByText('Could not connect').or(page.getByText('already'))).toBeVisible({ timeout: 10000 })
  })

})

test.describe('Premium Content Gating', () => {

  test('settings page shows premium role badge for premium_user', async ({ page, request }) => {
    const email = `prem_e2e_${Date.now()}@test.com`
    const password = 'TestPass123!'
    await request.post(`${API_URL}/auth/register`, {
      data: { email, password, role: 'premium_user' }
    })

    await page.goto('/login')
    await page.fill('input[type="email"]', email)
    await page.fill('input[type="password"]', password)
    await page.click('button:has-text("Sign In")')
    await expect(page).toHaveURL('/', { timeout: 15000 })

    await page.getByRole('link', { name: 'Settings' }).click()
    await expect(page).toHaveURL(/\/settings/)
    await expect(page.getByText(/Premium \(DB\)/)).toBeVisible()
  })

})
