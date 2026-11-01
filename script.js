/**
 * Lastwell - Modern Retirement Planning Site Script
 * Handles Theme Toggling and Interactive Retirement Estimator
 */

(function () {
  'use strict';

  // --- Theme Management ---
  const THEME_STORAGE_KEY = 'lastwell-theme';
  
  function getPreferredTheme() {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    if (savedTheme) {
      return savedTheme;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-bs-theme', theme);
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      const isDark = theme === 'dark';
      themeBtn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      const icon = themeBtn.querySelector('i');
      if (icon) {
        icon.className = isDark ? 'bi bi-sun-fill' : 'bi bi-moon-stars-fill';
      }
    }
  }

  function initTheme() {
    const currentTheme = getPreferredTheme();
    applyTheme(currentTheme);

    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const activeTheme = document.documentElement.getAttribute('data-bs-theme') || 'light';
        const newTheme = activeTheme === 'dark' ? 'light' : 'dark';
        localStorage.setItem(THEME_STORAGE_KEY, newTheme);
        applyTheme(newTheme);
      });
    }

    // Listen for OS theme preference changes
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
      if (!localStorage.getItem(THEME_STORAGE_KEY)) {
        applyTheme(e.matches ? 'dark' : 'light');
      }
    });
  }

  // --- Helpers for Formatting ---
  function formatCurrency(val) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(val);
  }

  function parseNum(val, defaultVal = 0) {
    const parsed = parseFloat(val);
    return isNaN(parsed) ? defaultVal : parsed;
  }

  // --- Interactive Retirement Estimator ---
  function initEstimator() {
    const calculator = document.getElementById('retirement-calculator');
    if (!calculator) return;

    // Mode 1: Longevity (How Long Will It Last?)
    const m1SavingsInput = document.getElementById('m1-savings');
    const m1SavingsSlider = document.getElementById('m1-savings-slider');
    const m1SpendInput = document.getElementById('m1-spending');
    const m1SpendSlider = document.getElementById('m1-spending-slider');
    const m1IncomeInput = document.getElementById('m1-income');
    const m1ReturnInput = document.getElementById('m1-return');
    const m1AgeInput = document.getElementById('m1-age');

    const m1OutputYears = document.getElementById('m1-output-years');
    const m1OutputAge = document.getElementById('m1-output-age');
    const m1OutputNote = document.getElementById('m1-output-note');
    const m1ProgressBar = document.getElementById('m1-progress-bar');

    // Mode 2: Spending (How Much Can I Spend?)
    const m2SavingsInput = document.getElementById('m2-savings');
    const m2SavingsSlider = document.getElementById('m2-savings-slider');
    const m2YearsInput = document.getElementById('m2-years');
    const m2YearsSlider = document.getElementById('m2-years-slider');
    const m2IncomeInput = document.getElementById('m2-income');
    const m2ReturnInput = document.getElementById('m2-return');

    const m2OutputMonthly = document.getElementById('m2-output-monthly');
    const m2OutputAnnual = document.getElementById('m2-output-annual');
    const m2OutputBreakdown = document.getElementById('m2-output-breakdown');

    // Mode 3: Target (How Much Do I Need?)
    const m3SpendInput = document.getElementById('m3-spending');
    const m3SpendSlider = document.getElementById('m3-spending-slider');
    const m3YearsInput = document.getElementById('m3-years');
    const m3YearsSlider = document.getElementById('m3-years-slider');
    const m3IncomeInput = document.getElementById('m3-income');
    const m3ReturnInput = document.getElementById('m3-return');

    const m3OutputTarget = document.getElementById('m3-output-target');
    const m3OutputRule25 = document.getElementById('m3-output-rule25');
    const m3OutputNote = document.getElementById('m3-output-note');

    // Helper to sync slider and text input
    function syncInputs(input, slider, callback) {
      if (!input || !slider) return;
      slider.addEventListener('input', () => {
        input.value = slider.value;
        if (callback) callback();
      });
      input.addEventListener('input', () => {
        slider.value = input.value;
        if (callback) callback();
      });
    }

    // --- Calculation 1: Longevity ---
    function calcLongevity() {
      if (!m1SavingsInput || !m1SpendInput) return;

      const savings = Math.max(0, parseNum(m1SavingsInput.value, 500000));
      const monthlySpending = Math.max(0, parseNum(m1SpendInput.value, 3500));
      const guaranteedIncome = Math.max(0, parseNum(m1IncomeInput ? m1IncomeInput.value : 0, 0));
      const annualReturn = parseNum(m1ReturnInput ? m1ReturnInput.value : 5, 5);
      const currentAge = Math.max(18, parseNum(m1AgeInput ? m1AgeInput.value : 65, 65));

      const netMonthlyWithdrawal = Math.max(0, monthlySpending - guaranteedIncome);

      if (netMonthlyWithdrawal === 0) {
        m1OutputYears.textContent = 'Indefinite';
        m1OutputAge.textContent = 'Income covers 100% of spending';
        m1OutputNote.textContent = 'Your guaranteed income fully covers your spending without withdrawing any principal savings.';
        if (m1ProgressBar) {
          m1ProgressBar.style.width = '100%';
          m1ProgressBar.className = 'progress-bar bg-success';
        }
        return;
      }

      const r = (annualReturn / 100) / 12;
      const initialMonthlyGrowth = savings * r;

      // Check if sustainable indefinitely
      if (r > 0 && netMonthlyWithdrawal <= initialMonthlyGrowth) {
        m1OutputYears.textContent = 'Indefinite (Perpetual)';
        m1OutputAge.textContent = `Portfolio grows over time`;
        m1OutputNote.textContent = `Your projected investment returns (${formatCurrency(initialMonthlyGrowth)}/mo) exceed your net withdrawals (${formatCurrency(netMonthlyWithdrawal)}/mo).`;
        if (m1ProgressBar) {
          m1ProgressBar.style.width = '100%';
          m1ProgressBar.className = 'progress-bar bg-success';
        }
        return;
      }

      // Discrete monthly compounding simulation
      let balance = savings;
      let months = 0;
      const maxMonths = 1200; // 100 years max simulation

      while (balance > 0 && months < maxMonths) {
        balance = balance * (1 + r) - netMonthlyWithdrawal;
        months++;
      }

      if (months >= maxMonths) {
        m1OutputYears.textContent = '100+ Years';
        m1OutputAge.textContent = `Lasts beyond age ${currentAge + 100}`;
        m1OutputNote.textContent = `At this rate, your portfolio is projected to last over a century.`;
        if (m1ProgressBar) {
          m1ProgressBar.style.width = '100%';
          m1ProgressBar.className = 'progress-bar bg-success';
        }
      } else {
        const years = Math.floor(months / 12);
        const remMonths = months % 12;
        const depletionAge = currentAge + years;

        m1OutputYears.textContent = years > 0 
          ? (remMonths > 0 ? `${years} yrs, ${remMonths} mos` : `${years} Years`)
          : `${remMonths} Months`;
        
        m1OutputAge.textContent = `Projected to last until age ${depletionAge}`;
        m1OutputNote.textContent = `Net monthly portfolio withdrawal: ${formatCurrency(netMonthlyWithdrawal)} (${formatCurrency(monthlySpending)} spending minus ${formatCurrency(guaranteedIncome)} income).`;

        if (m1ProgressBar) {
          // Standard 30-year retirement scale
          const percentage = Math.min(100, Math.round((years / 35) * 100));
          m1ProgressBar.style.width = `${percentage}%`;
          if (years >= 30) {
            m1ProgressBar.className = 'progress-bar bg-success';
          } else if (years >= 20) {
            m1ProgressBar.className = 'progress-bar bg-info';
          } else if (years >= 10) {
            m1ProgressBar.className = 'progress-bar bg-warning';
          } else {
            m1ProgressBar.className = 'progress-bar bg-danger';
          }
        }
      }
    }

    // --- Calculation 2: Spending ---
    function calcSpending() {
      if (!m2SavingsInput || !m2YearsInput) return;

      const savings = Math.max(0, parseNum(m2SavingsInput.value, 600000));
      const years = Math.max(1, parseNum(m2YearsInput.value, 30));
      const guaranteedIncome = Math.max(0, parseNum(m2IncomeInput ? m2IncomeInput.value : 0, 0));
      const annualReturn = parseNum(m2ReturnInput ? m2ReturnInput.value : 5, 5);

      const months = years * 12;
      const r = (annualReturn / 100) / 12;

      let monthlyFromSavings = 0;
      if (r === 0) {
        monthlyFromSavings = savings / months;
      } else {
        // Annuity PMT: P * r / (1 - (1+r)^(-n))
        monthlyFromSavings = (savings * r) / (1 - Math.pow(1 + r, -months));
      }

      const totalMonthly = monthlyFromSavings + guaranteedIncome;
      const totalAnnual = totalMonthly * 12;

      if (m2OutputMonthly) m2OutputMonthly.textContent = `${formatCurrency(totalMonthly)} / mo`;
      if (m2OutputAnnual) m2OutputAnnual.textContent = `${formatCurrency(totalAnnual)} / year`;
      if (m2OutputBreakdown) {
        m2OutputBreakdown.textContent = guaranteedIncome > 0
          ? `Includes ${formatCurrency(monthlyFromSavings)}/mo from portfolio + ${formatCurrency(guaranteedIncome)}/mo other income over ${years} years.`
          : `Funded entirely from your portfolio over a ${years}-year retirement horizon.`;
      }
    }

    // --- Calculation 3: Target Nest Egg ---
    function calcTarget() {
      if (!m3SpendInput || !m3YearsInput) return;

      const desiredMonthly = Math.max(0, parseNum(m3SpendInput.value, 4000));
      const guaranteedIncome = Math.max(0, parseNum(m3IncomeInput ? m3IncomeInput.value : 0, 0));
      const years = Math.max(1, parseNum(m3YearsInput.value, 30));
      const annualReturn = parseNum(m3ReturnInput ? m3ReturnInput.value : 5, 5);

      const netMonthlyNeed = Math.max(0, desiredMonthly - guaranteedIncome);
      const months = years * 12;
      const r = (annualReturn / 100) / 12;

      let targetNestEgg = 0;
      if (netMonthlyNeed === 0) {
        targetNestEgg = 0;
      } else if (r === 0) {
        targetNestEgg = netMonthlyNeed * months;
      } else {
        // Present value of annuity: PMT * (1 - (1+r)^(-n)) / r
        targetNestEgg = netMonthlyNeed * (1 - Math.pow(1 + r, -months)) / r;
      }

      const ruleOf25 = (netMonthlyNeed * 12) * 25;

      if (m3OutputTarget) m3OutputTarget.textContent = formatCurrency(Math.round(targetNestEgg));
      if (m3OutputRule25) m3OutputRule25.textContent = `4% Rule Target: ${formatCurrency(Math.round(ruleOf25))}`;
      if (m3OutputNote) {
        m3OutputNote.textContent = guaranteedIncome > 0
          ? `Based on net monthly withdrawal need of ${formatCurrency(netMonthlyNeed)} (${formatCurrency(desiredMonthly)} spending minus ${formatCurrency(guaranteedIncome)} guaranteed income).`
          : `Based on fully funding ${formatCurrency(desiredMonthly)}/mo across a ${years}-year period with ${annualReturn}% annual return.`;
      }
    }

    // Wire up listeners
    syncInputs(m1SavingsInput, m1SavingsSlider, calcLongevity);
    syncInputs(m1SpendInput, m1SpendSlider, calcLongevity);
    if (m1IncomeInput) m1IncomeInput.addEventListener('input', calcLongevity);
    if (m1ReturnInput) m1ReturnInput.addEventListener('input', calcLongevity);
    if (m1AgeInput) m1AgeInput.addEventListener('input', calcLongevity);

    syncInputs(m2SavingsInput, m2SavingsSlider, calcSpending);
    syncInputs(m2YearsInput, m2YearsSlider, calcSpending);
    if (m2IncomeInput) m2IncomeInput.addEventListener('input', calcSpending);
    if (m2ReturnInput) m2ReturnInput.addEventListener('input', calcSpending);

    syncInputs(m3SpendInput, m3SpendSlider, calcTarget);
    syncInputs(m3YearsInput, m3YearsSlider, calcTarget);
    if (m3IncomeInput) m3IncomeInput.addEventListener('input', calcTarget);
    if (m3ReturnInput) m3ReturnInput.addEventListener('input', calcTarget);

    // Preset Buttons
    const presets = document.querySelectorAll('[data-preset]');
    presets.forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.getAttribute('data-preset');
        if (type === 'fire') {
          // Early Retirement / FIRE
          if (m1SavingsInput) m1SavingsInput.value = 1200000;
          if (m1SavingsSlider) m1SavingsSlider.value = 1200000;
          if (m1SpendInput) m1SpendInput.value = 4000;
          if (m1SpendSlider) m1SpendSlider.value = 4000;
          if (m1IncomeInput) m1IncomeInput.value = 0;
          if (m1ReturnInput) m1ReturnInput.value = 5.5;
          if (m1AgeInput) m1AgeInput.value = 45;
        } else if (type === 'traditional') {
          // Traditional Retirement
          if (m1SavingsInput) m1SavingsInput.value = 650000;
          if (m1SavingsSlider) m1SavingsSlider.value = 650000;
          if (m1SpendInput) m1SpendInput.value = 4200;
          if (m1SpendSlider) m1SpendSlider.value = 4200;
          if (m1IncomeInput) m1IncomeInput.value = 1800;
          if (m1ReturnInput) m1ReturnInput.value = 5.0;
          if (m1AgeInput) m1AgeInput.value = 65;
        } else if (type === 'conservative') {
          // Conservative
          if (m1SavingsInput) m1SavingsInput.value = 400000;
          if (m1SavingsSlider) m1SavingsSlider.value = 400000;
          if (m1SpendInput) m1SpendInput.value = 3000;
          if (m1SpendSlider) m1SpendSlider.value = 3000;
          if (m1IncomeInput) m1IncomeInput.value = 1200;
          if (m1ReturnInput) m1ReturnInput.value = 3.5;
          if (m1AgeInput) m1AgeInput.value = 67;
        }
        calcLongevity();
      });
    });

    // Run initial calculations
    calcLongevity();
    calcSpending();
    calcTarget();
  }

  // --- Smooth Scroll for in-page anchors ---
  function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener('click', function (e) {
        const targetId = this.getAttribute('href');
        if (targetId === '#' || targetId === '#!') return;
        const target = document.querySelector(targetId);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          target.focus();
        }
      });
    });
  }

  // DOM Content Loaded
  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initEstimator();
    initSmoothScroll();
  });
})();

