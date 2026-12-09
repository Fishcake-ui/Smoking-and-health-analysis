# Smoking and Health Analysis Dashboard

> Part of the portfolio of **Abdulazeem Shaikh** · [Portfolio & CV](https://lscmdigital.org/about/) · [LSCM Digital](https://lscmdigital.org) · [All projects](https://github.com/Fishcake-ui)

**Stack:** HTML, CSS, JavaScript, D3 v7 · Python (pandas, NumPy, SciPy, statsmodels) · Power BI DAX  
**Methods:** adjusted logistic regression (odds ratios), chi-square, dose-response trend test, Cohen's d effect sizes

An interactive dashboard for the Sapphire IQ Smoking and Health Analysis project (10,000 patient records). It covers the four objectives in the brief: patient KPIs, calculated columns (with the Power BI DAX formulas), smoking patterns and health indicators, and demographics with smoking exposure. Each finding is backed by a statistical test.

> Educational analysis of associations in a practice dataset. It does not diagnose anyone or show that smoking causes, or does not cause, any condition.

## Key findings

- **KPIs:** 10,000 patients; 3,015 current smokers (30.2%); 7,227 with a recorded organ; 5,772 with a recorded condition.
- **Cigarettes:** current smokers average 17.1 cigarettes a day. Former smokers have 0 recorded, so their past dose is unknown.
- **Conditions:** lungs are the most recorded organ and COPD the most common condition. The organ mix is the same for current, former and never smokers (chi-square p = 0.48).
- **No link between smoking and recorded conditions:** adjusted odds ratio for current vs never smokers 0.96 (95% CI 0.87 to 1.06), controlling for age, gender and BMI; no dose-response trend across pack-years (p = 0.06).
- **Health indicators do differ:** current smokers average +8.1 mg/dL cholesterol, +4.0 mmHg systolic BP and +3.0 bpm resting heart rate compared with never-smokers (all p < 0.001, small effects, Cohen's d about 0.25).
- **BP risk:** 60.5% of patients fall in the High band. Cholesterol differs only slightly by BP category (eta squared 0.001).
- **Demographics:** the share who smoke is about the same across age groups, gender and region.

## Calculated columns

| Column | Rule |
|---|---|
| Age Group | 18–29, 30–44, 45–59, 60+ |
| BP Risk Category | High: systolic ≥ 130 or diastolic ≥ 80; Elevated: systolic 120–129 and diastolic < 80; Lower Range: otherwise |
| Pack Years | cigarettes per day ÷ 20 × years smoking |
| Exposure Level | Never; Former (dose not recorded); Current < 10, 10–20, > 20 pack-years |

The DAX for each, and for the four KPI measures, is shown on the dashboard.

## Data notes

- "No Recorded Organ Condition" still includes hypertension, high cholesterol and type 2 diabetes (1,237 patients), and 2,692 patients have an organ named but "No Diagnosed Condition". The organ and condition KPIs therefore measure different things.
- Former smokers have 0 cigarettes per day recorded.
- No missing values; all patient IDs are unique.

## Repository layout

```
index.html         the dashboard
sh.css             styles
sh-core.js         formatting helpers and all calculations
sh-draw.js         charts and tables (D3 v7)
dash-shim.js       small runtime that loads the data and redraws on filter changes
data/              original CSV and the cleaned CSV with derived columns
outputs/stats.json results of the statistical tests
analysis/stats.py  Python script: derived columns and all tests
Project_Brief.pdf  the original project brief
```

## Run it

```bash
python -m http.server 8000
# open http://localhost:8000
```

Or publish with **GitHub Pages**: Settings, Pages, Deploy from branch, `main`, `/ (root)`.

To regenerate the statistics:

```bash
pip install pandas numpy scipy statsmodels
python analysis/stats.py data/Smoking_Health_Analysis.csv outputs
mv outputs/smoking_health_clean.csv data/
```

## About the author

**Abdulazeem Shaikh**, Logistics Systems Developer and Student Researcher. BBA Logistics and Supply Chain Management, Symbiosis Skills and Professional University, Pune (2025 to 2028). Founder of [LSCM Digital](https://lscmdigital.org). Lean Six Sigma Master Black Belt.

- Portfolio and CV: [lscmdigital.org/about](https://lscmdigital.org/about/)
- LinkedIn: [abdulazeem-shaikh](https://www.linkedin.com/in/abdulazeem-shaikh)
- Email: abdulazeem.shaikh@lscmdigital.org

Built in December 2026 for a Sapphire IQ Business Analytics internship project brief.
