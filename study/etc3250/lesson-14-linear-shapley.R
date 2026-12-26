# Lesson 14 starter: Shapley values for a linear model
#
# Task: write phi_linear(fit, data, row), each predictor's Shapley contribution to one case's
#   prediction from a fitted lm(), using the linear-model formula in Molnar ch 17 (the one the
#   Practice gives). Then use it for the Practice on a penguins pair (step 4).
# You need: R 4.6 or later and the kernelshap package (it's in Tutorial 1's install line).
# Run the check after your attempt: open this file in RStudio and press Source. The check at
#   the bottom tries your function on a model and data of my own, and prints "All checks
#   passed". It shows the properties your answer must have, so open it only after you've tried
#   the task.
#
# Credits: starter and check written for this study plan; nothing is copied from the readings.
# The formula and the efficiency property are in Molnar, Interpretable Machine Learning,
# 3rd ed., ch 17 "Shapley Values" (https://christophm.github.io/interpretable-ml-book/shapley.html,
# CC BY-NC-SA 4.0). The check compares with kernelshap (Mayer & Watson; GPL).

phi_linear <- function(fit, data, row) {
  # fit: a model fitted with lm() on numeric predictors (no interactions or factors)
  # data: the background data: a data frame holding (at least) the model's predictors; the
  #   "average" in the formula is taken over these rows
  # row: a one-row data frame, the case to explain, with the same predictor columns
  # Returns: a named numeric vector, one contribution per predictor, named by the predictor.

  # TODO (step 1): take the slopes from coef(fit), leaving out the intercept; their names are
  #   the predictors.

  # TODO (step 2): for each predictor, the case's value (from row) and its mean over data.

  # TODO (step 3): put them into the linear-model formula from Molnar ch 17, one value per
  #   predictor, and return them with the predictors' names.
  NULL
}

# ---- Use it: the Practice (a penguins pair) -----------------------------------------------
# TODO (step 4): load palmerpenguins, drop the rows with missing values in your columns, fit
#   lm() with one response and two predictors of your choice, pick one penguin (one row), and
#   call phi_linear(your_fit, your_data, that_row). Then do the Practice's two checks yourself:
#   (a) the contributions add up to that penguin's prediction minus the mean prediction over
#   your data; (b) kernelshap::kernelshap(your_fit, X = that_row[, preds], bg_X = your_data[, preds]),
#   where preds holds your two predictors' names, gives (nearly) the same values in its $S.
#   Record them in your Practice doc.


# ===== Self-check: open it only after you've tried the task =================================
# A model and data of my own (no penguins). It checks the properties a Shapley value must
# have and compares with kernelshap; it never shows the formula as code.
set.seed(1414)
bg <- data.frame(u = rnorm(80, mean = 20, sd = 4),
                 v = runif(80, min = 0, max = 10),
                 w = rnorm(80))
bg$y <- 4 - 1.5 * bg$u + 0.8 * bg$v + 2.5 * bg$w + rnorm(80, sd = 1.2)
fit <- lm(y ~ u + v + w, data = bg)
case <- data.frame(u = 26, v = 1.5, w = -0.7)

phi <- phi_linear(fit, bg, case)
stopifnot("phi_linear() must return a numeric vector: it returns NULL (fill in the TODO steps)" =
            is.numeric(phi))
stopifnot("phi_linear() must give one value per predictor (u, v, w), named by the predictor, with no intercept" =
            length(phi) == 3 && setequal(names(phi), c("u", "v", "w")))
gap <- unname(predict(fit, case) - mean(predict(fit, bg)))
stopifnot("Efficiency fails: the contributions must add up to the case's prediction minus the mean prediction over the background data" =
            isTRUE(all.equal(sum(phi), gap, tolerance = 1e-8)))

at_mean <- data.frame(u = mean(bg$u), v = 3, w = mean(bg$w))
phi_m <- phi_linear(fit, bg, at_mean)
stopifnot("A predictor whose value equals its background mean must get 0 (u and w here)" =
            is.numeric(phi_m) && isTRUE(all.equal(unname(phi_m[c("u", "w")]), c(0, 0), tolerance = 1e-8)))

bg$y0 <- 7 + 3 * bg$u            # v plays no part in this response
fit0 <- lm(y0 ~ u + v, data = bg)
phi0 <- phi_linear(fit0, bg, data.frame(u = 15, v = 9))
stopifnot("A predictor the model doesn't use (v here, slope 0) must get 0" =
            is.numeric(phi0) && abs(phi0[["v"]]) < 1e-8)
cat("Shapley properties: checks passed\n")

if (requireNamespace("kernelshap", quietly = TRUE)) {
  ks <- kernelshap::kernelshap(fit, X = case, bg_X = bg[, c("u", "v", "w")], verbose = FALSE)
  ks_phi <- ks$S[1, ]
  cat("Yours:     ", format(round(phi[names(ks_phi)], 4)), "\n")
  cat("kernelshap:", format(round(ks_phi, 4)), "\n")
  stopifnot("Your values differ from kernelshap's (it computes them exactly for 3 predictors)" =
              isTRUE(all.equal(unname(phi[names(ks_phi)]), unname(ks_phi), tolerance = 1e-6)))
} else {
  cat("kernelshap isn't installed, so the comparison was skipped: install.packages(\"kernelshap\")\n")
}
cat("All checks passed\n")
