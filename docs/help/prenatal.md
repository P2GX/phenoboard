# Prenatal cases

Phenoboard can curate fetuses and pregnancies, including ultrasound (sonography) findings measured at specific gestational ages, and termination of pregnancy or fetal death. This page walks through a prenatal case. Read the [case report page](case.md) first; the steps are the same except for the additions described here.

## Gestational ages

Prenatal ages are written as **G**, the number of weeks, and optionally the days: `G20w` is 20 weeks, `G32w4d` is 32 weeks and 4 days. Weeks 1 to 42 and days 0 to 6 are accepted.
You can type such an age in the age dialog, or use the gestational input in the sonography dialog (weeks and days boxes).

## Demographics: sex, age and vital status

If applicable, it is recommended to set age of death using the Demographics dialog.

<figure>

  ![Phenoboard](img/demographic-mortality.png)

  <figcaption>
    <b>Figure 1</b>. Screenshot of the demographic dialog with Deceased set to <b>yes</b>.
  </figcaption>
</figure>


1. Click the age buttons to set the age of onset and the age at last encounter. A gestational age is fine for both.
2. If the pregnancy ended in the death of the fetus or a termination, set **Deceased** to **yes**.
   Two further fields appear:
   - **Time of death**: a gestational age (or a postnatal age, for a later death).
   - **Cause of death**: *Therapeutic abortion* (HP:0030449), *Stillbirth* (HP:0003826), or
     *Miscarriage* (HP:0005268). Leave it at *not given* if the publication does not say.
3. If you set Deceased back to **no** or **na**, both fields are cleared again.

## Cause of death terms

| Term | Use when the publication reports |
|---|---|
| **Stillbirth** (HP:0003826) | death of the fetus in utero late in pregnancy (HPO: at least 22 weeks) |
| **Miscarriage** (HP:0005268) | spontaneous loss of the pregnancy earlier (HPO: before 22 weeks) |
| **Therapeutic abortion** (HP:0030449) | a deliberate termination of the pregnancy, for example because of fetal anomalies or risk to the mother. Often referred to as **termination of pregnancy**. |

The gestational-age boundary between stillbirth and miscarriage differs between countries and
organisations (20, 22, 24 or 28 weeks; see [PMID:27431422](https://pubmed.ncbi.nlm.nih.gov/27431422/)).
Follow the wording of the publication, and record the actual gestational age of death in the **Time of death** field, so the data stay interpretable whichever definition is used.

## Adding sonography measurement findings

Prenatal sonography findings are often provided as measurements and percentiles. Phenoboard provides a dialog with which to efficiently enter such findings. Open the dialog using the button that is to the right of the HPO Annotations button (which is for text mining).


<figure>

  ![Phenoboard](img/add-sonography.png)

  <figcaption>
    <b>Figure 2</b>. Buttons to open text mining (on the left left) and prenatal sonography (on the right).
  </figcaption>
</figure>



Click **Add prenatal sonography** in the HPO Annotations section. The dialog lists measurements that
have numeric cutoffs (femur length, thoracic circumference, ratios, and so on).

<figure>

  ![Phenoboard](img/prenatal-sono.png)

  <figcaption>
    <b>Figure 3</b>. Prenatal sonography dialog.
  </figcaption>
</figure>




1. **Gestational age of the exam.** Enter it once at the top. It applies to every finding of that exam (required).
2. **Choose a tile for each measurement.**

   | Tile | Meaning | Annotation |
   |---|---|---|
   | Low | below the low threshold shown in the table | the "Decreased ..." term, observed |
   | Normal | within the normal range | the parent "Abnormal ..." term, **excluded** |
   | High | above the high threshold | the "Increased ..." term, observed |
   | N/A | not reported (the default) | nothing |

   The thresholds (a percentile such as `< 5th`, or a ratio such as `< 0.89`) are shown in the table; the
   info icon gives any note about the cutoff. A tile is greyed out if no such term exists for that
   measurement (for example, there is no High term for some measures).
3. **Several visits.** Click **Add exam** to keep the findings so far and start the next exam: the tiles
   and the age are cleared and you enter the next gestational age. Exams already added appear as
   chips and can be removed.
4. Click **Apply** when finished. Any tiles chosen but not yet added with *Add exam* are included.
   *Cancel* or Esc discards everything.

::: tip
Use the search above the table to find a measurement quickly.
:::

## Other findings

Qualitative findings (for example "Polyhydramnios") are entered with the normal
[text mining](case.md) or autocomplete window, using **Add HPO Annotations**. You can use both
tools for the same case, in either order, because sonography findings are added to the existing
list.

## Limitations of the current phenopacket schema

- Excluded findings (the **Normal** tiles) cannot carry an age of onset in version 2 of the
  Phenopacket Schema, so the gestational age is recorded only for observed findings.
- Each HPO term can be recorded once per individual. If the same term is found in more than one exam,
  Phenoboard keeps one entry: an observed finding wins over an excluded one, and among
  observed findings the **earliest** age is kept.

These limits are expected to be lifted in version 3 of the Phenopacket Schema.

## Editing a case later

The **Edit** button in the [cohort editor](cohort-editor.md) opens the individual's data, including
the three ages (onset, last encounter, time of death) and the cause of death.

## For curators: checklist

- [ ] PMID looked up, individual ID entered
- [ ] Ages set (onset, last encounter; time of death if deceased)
- [ ] Sonography: one exam per gestational age, each with its measurements
- [ ] Qualitative findings added with text mining or autocomplete
- [ ] Cause of death chosen, if reported