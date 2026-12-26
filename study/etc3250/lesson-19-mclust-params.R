# Lesson 19 starter: counting a Gaussian mixture's parameters
#
# Task: write n_params(model, G, d), the number of free parameters in a G-cluster Gaussian
#   mixture in d dimensions, for the models EII, VII, EEI, VVI, EEE, VVE and VVV.
# You need: R 4.6 or later and the mclust package (it's in Tutorial 1's install line).
# Run the check after your attempt: open this file in RStudio and press Source. The check at
#   the bottom compares your counts with mclust's own for some (model, G, d) of my choosing,
#   and prints "All checks passed". It shows mclust's numbers when yours differ, so open it
#   only after you've tried the task.
#
# Why this matters: mclust picks the model and number of clusters with BIC, and BIC charges
# for every parameter (2 log L - m log n, bigger is better, as mclust prints it). Tutorial 11
# asks you to count them, and the lesson's readings give the model table but not the rule.
#
# Credits: starter and check written for this study plan; nothing is copied from the readings.
# The model names and the volume/shape/orientation idea are from the course's Week 10 slides,
# "Parametrisation of the var-cov matrices" (https://iml.numbat.space/week10/slides.html), and
# HOML ch 22 (https://bradleyboehmke.github.io/HOML/model-clustering.html), both cited.
# The check uses mclust's nMclustParams() (Fraley, Raftery & Scrucca; GPL).

# ---- The idea (read before you write the function) ---------------------------------------
# A mixture of G multivariate normals in d dimensions has three kinds of parameter:
#   - the means: one d-vector per cluster;
#   - the mixing proportions: one per cluster, but they must add up to 1, so one is not free;
#   - the variance-covariance matrices, written Sigma_k = lambda_k D_k A_k t(D_k), where
#       lambda_k (volume) is one number,
#       A_k (shape) is a diagonal matrix whose product is fixed at 1, so it has d - 1 free numbers,
#       D_k (orientation) is a rotation, which has d(d - 1)/2 free numbers.
# The model name gives one letter for each part, in the order volume, shape, orientation:
#   E = equal: one copy shared by every cluster;
#   V = variable: a separate copy for each of the G clusters;
#   I = identity: fixed (the shape is round, or the axes aren't rotated), so no free numbers.
# Adding up the free numbers of each part gives the covariance count. A full covariance
# matrix has d(d + 1)/2 numbers: check that a V, V, V cluster's three parts add up to that.

n_params <- function(model, G, d) {
  # model: one of "EII", "VII", "EEI", "VVI", "EEE", "VVE", "VVV"
  # G: the number of clusters (1 or more); d: the number of variables (2 or more)
  # Returns: one whole number, the total count of free parameters.

  # TODO (step 1): count the means and the mixing proportions.

  # TODO (step 2): split the model name into its three letters (strsplit(model, "")[[1]]).

  # TODO (step 3): for each part (volume, shape, orientation), the free numbers in one copy;
  #   then 0, 1 or G copies, depending on its letter (I, E or V).

  # TODO (step 4): return the total.
  NULL
}

# ---- Use it (Tutorial 11, Exercise 1) ------------------------------------------------------
# TODO (step 5): answer the tutorial's parameter-count part with n_params(), working it out by
#   hand first. If your count disagrees with the tutorial's solution page, check it with
#   mclust::nMclustParams(modelName, d, G): the solution page's counts for that part were
#   found not to match mclust's when this starter was written.


# ===== Self-check: open it only after you've tried the task =================================
# It compares n_params() with mclust's own count for models, cluster numbers and dimensions
# of my choosing. It never shows how to count.
if (!requireNamespace("mclust", quietly = TRUE)) {
  stop("The check needs the mclust package: install.packages(\"mclust\")", call. = FALSE)
}

models <- c("EII", "VII", "EEI", "VVI", "EEE", "VVE", "VVV")
cases <- list(c(G = 1, d = 3), c(G = 2, d = 4), c(G = 5, d = 3), c(G = 6, d = 5))

first <- n_params("VVV", 2, 4)
stopifnot("n_params() must return one number: it returns NULL or something longer (fill in the TODO steps)" =
            is.numeric(first) && length(first) == 1 && !is.na(first))

wrong <- character(0)
for (m in models) {
  for (cs in cases) {
    yours <- n_params(m, cs[["G"]], cs[["d"]])
    theirs <- mclust::nMclustParams(m, d = cs[["d"]], G = cs[["G"]])
    if (!(is.numeric(yours) && length(yours) == 1 && isTRUE(yours == theirs))) {
      wrong <- c(wrong, sprintf("%s with G = %d, d = %d: yours %s, mclust %d", m,
                                cs[["G"]], cs[["d"]], format(yours), theirs))
    }
  }
}
if (length(wrong) > 0) cat("Counts that differ from mclust's:\n", paste0("  ", wrong, "\n"), sep = "")
stopifnot("Some counts differ from mclust's (listed above): check the part each model's letters change" =
            length(wrong) == 0)
cat("All checks passed\n")
