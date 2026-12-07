"""Statistics for the Smoking and Health Analysis dashboard (educational, associations only, no diagnoses).
Input: Smoking_Health_Analysis.csv (10,000 patients). Outputs: clean CSV with derived columns, stats.json {rows, meta}.
Derived: Age_Group (18-29, 30-44, 45-59, 60+); BP_Risk (Lower Range: SBP<120 and DBP<80; Elevated: SBP 120-129 and DBP<80;
High: SBP>=130 or DBP>=80, thresholds in the style of the 2017 ACC/AHA bands); Pack_Years = cigarettes/day / 20 x years;
Exposure_Level (Never; Former, dose not recorded; Current <10, 10-20, >20 pack-years).
"""
import json, sys, pathlib
import numpy as np, pandas as pd
from scipy import stats
import statsmodels.formula.api as smf

src, out = sys.argv[1], pathlib.Path(sys.argv[2])
CODE = pathlib.Path(__file__).read_text()
d = pd.read_csv(src)
d["Age_Group"] = pd.cut(d.Age, [17, 29, 44, 59, 200], labels=["18-29", "30-44", "45-59", "60+"]).astype(str)
s, dia = d.Systolic_BP_mmHg, d.Diastolic_BP_mmHg
d["BP_Risk"] = np.where((s >= 130) | (dia >= 80), "High", np.where(s >= 120, "Elevated", "Lower Range"))
d["Pack_Years"] = (d.Cigarettes_Per_Day / 20 * d.Years_Smoking).round(2)
d["Exposure_Level"] = np.select(
    [d.Smoking_Status == "Never Smoked", d.Smoking_Status == "Former Smoker", d.Pack_Years < 10, d.Pack_Years <= 20],
    ["1 Never smoked", "2 Former (dose not recorded)", "3 Current, under 10 pack-years", "4 Current, 10 to 20 pack-years"],
    "5 Current, over 20 pack-years")
d["Has_Condition"] = (d.Health_Condition != "No Diagnosed Condition").astype(int)
d["Has_Organ"] = (d.Diagnosed_Organ != "No Recorded Organ Condition").astype(int)
d["Current"] = (d.Smoking_Status == "Current Smoker").astype(int)

rows = []
def add(group, stat, value, p=None, verdict="", lo=None, hi=None):
    rows.append({"group": group, "statistic": stat, "value": None if value is None else round(float(value), 4),
                 "ci_low": None if lo is None else round(float(lo), 4), "ci_high": None if hi is None else round(float(hi), 4),
                 "p_value": None if p is None else float(f"{p:.3g}"), "verdict": verdict})

# data consistency
add("Data checks", "Organ recorded but no diagnosed condition", int(((d.Has_Organ == 1) & (d.Has_Condition == 0)).sum()), verdict="Organ label without a condition")
add("Data checks", "Condition recorded but no organ", int(((d.Has_Organ == 0) & (d.Has_Condition == 1)).sum()), verdict="Systemic conditions: hypertension, high cholesterol, type 2 diabetes")
add("Data checks", "Former smokers with cigarettes per day recorded", int(((d.Smoking_Status == "Former Smoker") & (d.Cigarettes_Per_Day > 0)).sum()), verdict="Former smokers' dose is not recorded")

# 1. condition vs smoking status
ct = pd.crosstab(d.Smoking_Status, d.Has_Condition)
chi, p, dof, _ = stats.chi2_contingency(ct)
add("Condition vs smoking status", "Chi-square (Cramer's V)", np.sqrt(chi / ct.values.sum()), p, "No association" if p > 0.05 else "Association")
# dose-response: Cochran-Armitage trend over exposure (never, current low, mid, high)
sub = d[d.Exposure_Level != "2 Former (dose not recorded)"]
lv = sub.Exposure_Level.str[0].astype(int).map({1: 0, 3: 1, 4: 2, 5: 3})
g = sub.groupby(lv).Has_Condition.agg(["sum", "size"])
t, N, R = g.index.values.astype(float), g["size"].values, g["sum"].values
pbar = R.sum() / N.sum()
T = (t * (R - N * pbar)).sum(); V = pbar * (1 - pbar) * ((N * t ** 2).sum() - (N * t).sum() ** 2 / N.sum())
z = T / np.sqrt(V)
add("Condition vs exposure", "Cochran-Armitage trend z", z, 2 * stats.norm.sf(abs(z)),
    "Prevalence falls as exposure rises" if z < 0 and abs(z) > 1.96 else ("Prevalence rises with exposure" if z > 1.96 else "No dose-response trend"))
# logistic regression adjusted
m = smf.logit("Has_Condition ~ C(Smoking_Status, Treatment('Never Smoked')) + Age + C(Gender) + BMI", data=d).fit(disp=0)
for k, lab in [("C(Smoking_Status, Treatment('Never Smoked'))[T.Current Smoker]", "Adjusted odds ratio, current vs never"),
               ("C(Smoking_Status, Treatment('Never Smoked'))[T.Former Smoker]", "Adjusted odds ratio, former vs never")]:
    ci = m.conf_int().loc[k]
    add("Condition vs smoking (logistic, adjusted for age, gender, BMI)", lab, np.exp(m.params[k]), m.pvalues[k],
        "Not different from 1 (no association)" if m.pvalues[k] > 0.05 else "Different from 1", np.exp(ci[0]), np.exp(ci[1]))
# organ mix vs smoking
ct = pd.crosstab(d.Smoking_Status, d.Diagnosed_Organ); chi, p, dof, _ = stats.chi2_contingency(ct)
add("Organ mix vs smoking status", "Chi-square (Cramer's V)", np.sqrt(chi / (ct.values.sum() * (min(ct.shape) - 1))), p, "Same organ mix for every smoking group" if p > 0.05 else "Organ mix differs")
# biomarkers current vs never (Welch t, Cohen d) and adjusted difference
cur, nev = d[d.Smoking_Status == "Current Smoker"], d[d.Smoking_Status == "Never Smoked"]
for col, lab in [("Total_Cholesterol_mg_dL", "Cholesterol (mg/dL)"), ("Systolic_BP_mmHg", "Systolic BP (mmHg)"), ("Diastolic_BP_mmHg", "Diastolic BP (mmHg)"), ("BMI", "BMI"), ("Resting_Heart_Rate_bpm", "Resting heart rate (bpm)")]:
    a, b = cur[col], nev[col]
    tt = stats.ttest_ind(a, b, equal_var=False)
    sp = np.sqrt(((len(a) - 1) * a.var() + (len(b) - 1) * b.var()) / (len(a) + len(b) - 2))
    diff = a.mean() - b.mean(); se = np.sqrt(a.var() / len(a) + b.var() / len(b))
    add("Current vs never smokers", lab + ": difference in means", diff, tt.pvalue,
        f"Cohen's d = {diff/sp:.2f}" + (" (small)" if abs(diff / sp) >= 0.2 else " (negligible)"), diff - 1.96 * se, diff + 1.96 * se)
r, p = stats.spearmanr(cur.Pack_Years, cur.Total_Cholesterol_mg_dL)
add("Current smokers only", "Pack-years vs cholesterol (Spearman rho)", r, p, "Higher exposure, higher cholesterol" if p < 0.05 and r > 0 else "No link with dose")
r, p = stats.spearmanr(cur.Cigarettes_Per_Day, cur.Resting_Heart_Rate_bpm)
add("Current smokers only", "Cigarettes per day vs heart rate (Spearman rho)", r, p, "More cigarettes, higher heart rate" if p < 0.05 and r > 0 else "No link with dose")
# cholesterol by BP category
gs = [x.Total_Cholesterol_mg_dL.values for _, x in d.groupby("BP_Risk")]
f, p = stats.f_oneway(*gs)
add("Cholesterol vs BP risk category", "ANOVA F", f, p, "Means differ" if p < 0.05 else "No real difference")
ss_b = sum(len(x) * (x.mean() - d.Total_Cholesterol_mg_dL.mean()) ** 2 for x in gs); ss_t = ((d.Total_Cholesterol_mg_dL - d.Total_Cholesterol_mg_dL.mean()) ** 2).sum()
add("Cholesterol vs BP risk category", "Eta squared", ss_b / ss_t, verdict=f"{ss_b/ss_t*100:.1f}% of cholesterol variation")
# smoking by age group
ct = pd.crosstab(d.Age_Group, d.Current); chi, p, dof, _ = stats.chi2_contingency(ct)
add("Current smoking vs age group", "Chi-square (Cramer's V)", np.sqrt(chi / ct.values.sum()), p, "Same share smokes in every age group" if p > 0.05 else "Share differs by age")
ct = pd.crosstab(d.Gender, d.Current); chi, p, dof, _ = stats.chi2_contingency(ct)
add("Current smoking vs gender", "Chi-square (Cramer's V)", np.sqrt(chi / ct.values.sum()), p, "No difference" if p > 0.05 else "Differs by gender")
ct = pd.crosstab(d.Region, d.Current); chi, p, dof, _ = stats.chi2_contingency(ct)
add("Current smoking vs region", "Chi-square (Cramer's V)", np.sqrt(chi / ct.values.sum()), p, "No difference" if p > 0.05 else "Differs by region")

meta = [{"label": "stats.py", "value": CODE, "type": "code", "lang": "python"},
        {"label": "Input", "value": "Smoking_Health_Analysis.csv (10,000 patients)"},
        {"label": "Note", "value": "Educational analysis of associations. It does not diagnose or show that smoking causes any condition."}]
(out / "stats.json").write_text(json.dumps({"rows": rows, "meta": meta}))
d.drop(columns=["Current"]).to_csv(out / "smoking_health_clean.csv", index=False)
print(pd.DataFrame(rows).to_string())
print(d.Exposure_Level.value_counts().sort_index())
print(d.groupby("Exposure_Level").Has_Condition.mean().round(3))
