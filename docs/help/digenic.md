# Digenic and multi-gene cases

Some individuals in a Mendelian cohort carry a variant in a **second gene** in addition to the variant(s) in the gene that defines the disease. Phenoboard lets you record these variants in the same cohort and the same interpretation, without creating a separate cohort type. Most individuals in the cohort can remain classic Mendelian cases, and only the individuals who need it get a variant in the additional gene.

## Digenic or melded?

Choose the representation that matches the biology described in the publication.

| Situation | Use |
|---|---|
| Variants in two genes **together** are reported to cause (or contribute to) **one** disease, so the second gene is part of the explanation for the same phenotype | A [Mendelian cohort](cohort-type.md) with an **additional gene** (this page) |
| Variants in two genes cause **two separate diseases**, and the individual shows a blend of both | A [Melded cohort](cohort-type.md) |

## How genes are organized

Every disease in a cohort has a list of genes. The **first gene in the list is the main gene**, the one used when the cohort was created. Any gene you add afterwards is an **additional gene**.

- Every variant is recorded together with its gene and reference transcript, so individuals with variants in different genes are kept apart correctly.
- An additional gene is available for the whole cohort. An individual only has variants in it if you add one.

## Adding an additional gene

1. Open the cohort (create a new one or load an existing cohort file).
2. In the cohort summary at the top of the cohort editor, find the disease name and its gene(s). Click **+ gene**.
3. Enter the **gene symbol** and click **Look up** (or press Enter). Phenoboard retrieves the **HGNC identifier** and the **RefSeq MANE Select transcript** for the gene. See [Entering variant data](variant-data.md) for why these matter.
4. Check the HGNC identifier and the transcript. You can edit both if needed (for example, if the publication used a different transcript).
5. Click the green check mark. The new gene now appears next to the main gene.

::: tip
Add the gene before you add the variant. A variant can only be entered for a gene that is in the cohort's gene list.
:::

## Adding the variant

Add the variant as you would for any other individual:

- For a **new case**, use the *Alleles* section of the [Add case](case.md) page.
- For an **existing individual**, use the `+` in the *Alleles* column of the [cohort editor](cohort-editor.md).

Choose the variant type (HGVS, SV or Intergenic). When the cohort has more than one gene, the dialog shows a **gene selector**. Select the additional gene before entering the variant. Then validate the variant and confirm, as usual. See [Variants](../variants/overview.md) for the three variant types.

## How the cohort editor shows it

Variants in the main gene are displayed as before. A variant in an additional gene is marked with a small **gene badge** in front of the variant, for example:

> <i>GENE2</i> c.1234A>G

so you can see at a glance that the individual has a variant in a second gene. Hover over the badge to see the gene name.

## Check & Fix and the mode of inheritance

*Check & Fix* compares the number of alleles with the mode of inheritance of the disease (for example, one allele for autosomal dominant, two for autosomal recessive). For this check, **only alleles in the main gene are counted**. An individual with one heterozygous variant in the main gene of an autosomal dominant disease plus a variant in an additional gene is therefore accepted, as is a classic Mendelian individual.

Conversely, an individual whose only variant is in the additional gene is reported, because the main gene has no alleles. Check that the variant was entered for the right gene.

::: warning Known limitation
The mode-of-inheritance check does not yet use the HPO term *Digenic inheritance* (HP:0010984). Enter the mode of inheritance of the main-gene disease (for example, autosomal dominant). If a disease is annotated *only* with *Digenic inheritance*, every individual will be reported as an inheritance mismatch.
:::

## Export

When you export phenopackets, all variants of all genes in the disease's gene list are written to the **same interpretation** for the individual, as separate genomic interpretations within one diagnosis. This is the standard [GA4GH Phenopacket](../background/phenopackets.md) representation of a digenic case.

## Current limitations

- Genes can be added but not yet removed from the interface. Add the gene only once you are sure you need it.
- The main gene is always the first one in the list. Add the main gene first when creating the cohort.