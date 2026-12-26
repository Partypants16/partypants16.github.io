# Lesson 13 starter: your own permutation importance
#
# Task: write perm_importance(), the mean drop in a classifier's test accuracy when one
#   predictor is shuffled, and perm_importance_all(), which does that for every predictor.
#   Then use them for the Practice on your Lesson 10 penguins forest (step 6).
# You need: R 4.6 or later and the randomForest package (it's in Tutorial 1's install line).
# Run the check after your attempt: open this file in RStudio and press Source. The check at
#   the bottom tries your functions on small models and data of my own, and prints "All checks
#   passed". It shows what the functions must do, so open it only after you've tried the task.
#
# Credits: starter and check written for this study plan; nothing is copied from the readings.
# The method is the one in Molnar, Interpretable Machine Learning, 3rd ed., ch 23 "Permutation
# Feature Importance" (https://christophm.github.io/interpretable-ml-book/feature-importance.html,
# CC BY-NC-SA 4.0), and the course's Week 7 slide "Permutation variable importance"
# (https://iml.numbat.space/week7/slides.html, cited).

perm_importance <- function(fit, test, var, outcome, reps = 20) {
  # fit: a fitted classifier; predict(fit, newdata = some_data) must return its class labels
  #   (a randomForest fit does this)
  # test: a data frame the model wasn't trained on, holding the predictors and the outcome
  # var: the name of the one predictor to shuffle, e.g. "bill_length_mm"
  # outcome: the name of the outcome column, e.g. "species"
  # reps: how many shuffles to average over
  # Returns: one number, the mean drop in test accuracy (a share from 0 to 1) over the shuffles.

  # TODO (step 1): the baseline: predict on test, and the share of predictions that equal the
  #   true class.

  # TODO (step 2): make a copy of test with only column `var` shuffled (sample() it), so it
  #   loses its link to the outcome while every other column stays as it was.

  # TODO (step 3): predict on the shuffled copy; its accuracy; the drop = baseline - shuffled.

  # TODO (step 4): repeat steps 2 and 3 `reps` times (a for loop or vapply()) and return the
  #   mean drop.
  NULL
}

perm_importance_all <- function(fit, test, outcome, reps = 20) {
  # Returns: a named numeric vector, one mean drop per predictor (every column of test except
  #   the outcome), named by the predictor.

  # TODO (step 5): loop perm_importance() over the predictors and name the results.
  NULL
}

# ---- Use it: the Practice (Lesson 10's penguins forest) -----------------------------------
# TODO (step 6): fit the penguins forest from Tutorial 6, Exercise 2
#   (https://iml.numbat.space/week6/tutorial.html) with importance = TRUE, keeping its test
#   split. Then run perm_importance_all() on the test split with reps = 20, rank the
#   predictors, and set your ranking beside randomForest::importance(your_fit, type = 1).
#   Record both in your Practice doc. Set a seed first, so your shuffles can be repeated.


# ===== Self-check: open it only after you've tried the task =================================
# Small data and models of my own (no penguins): a rule that looks at one column only, and a
# forest where one column matters far more than the others. It never shows the loop itself.
if (!requireNamespace("randomForest", quietly = TRUE)) {
  stop("The check needs the randomForest package: install.packages(\"randomForest\")", call. = FALSE)
}

set.seed(3250)
n <- 300
toy <- data.frame(a = runif(n), b = runif(n), c = runif(n))
toy$cls <- factor(ifelse(toy$a > 0.5, "up", "down"), levels = c("down", "up"))

# A "model" that predicts from column a alone and ignores b and c.
rule_on_a <- structure(list(), class = "rule_on_a")
predict.rule_on_a <- function(object, newdata, ...) {
  factor(ifelse(newdata$a > 0.5, "up", "down"), levels = c("down", "up"))
}

imp_b <- perm_importance(rule_on_a, toy, "b", "cls", reps = 10)
stopifnot("perm_importance() must return one number: it returns NULL or something longer (fill in steps 1 to 4)" =
            is.numeric(imp_b) && length(imp_b) == 1 && !is.na(imp_b))
stopifnot("A column the model ignores must get importance 0: shuffling b gave something else" =
            isTRUE(all.equal(imp_b, 0)))
stopifnot("Shuffling c (also ignored) must give 0 too" =
            isTRUE(all.equal(perm_importance(rule_on_a, toy, "c", "cls", reps = 10), 0)))

imp_a <- perm_importance(rule_on_a, toy, "a", "cls", reps = 20)
stopifnot("Shuffling the only column the model uses should cost about half its accuracy here (it starts at 100%); check the sign of your drop (baseline minus shuffled)" =
            is.numeric(imp_a) && length(imp_a) == 1 && imp_a > 0.3 && imp_a < 0.7)
cat("perm_importance(): checks passed\n")

all_imp <- perm_importance_all(rule_on_a, toy, "cls", reps = 5)
stopifnot("perm_importance_all() must return a numeric vector: it returns NULL (fill in step 5)" =
            is.numeric(all_imp))
stopifnot("perm_importance_all() must give one value per predictor (a, b, c), named by the predictor, and never one for the outcome" =
            length(all_imp) == 3 && setequal(names(all_imp), c("a", "b", "c")))
stopifnot("Every importance must be a finite number" = all(is.finite(all_imp)))
stopifnot("Column a must come out on top for the rule that uses only a" =
            names(which.max(all_imp)) == "a")
cat("perm_importance_all(): checks passed\n")

# A forest on data where a matters a lot, b a little and c not at all.
set.seed(2507)
make_toy <- function(n) {
  d <- data.frame(a = rnorm(n), b = rnorm(n), c = rnorm(n))
  d$cls <- factor(ifelse(2 * d$a + 0.5 * d$b + rnorm(n, sd = 0.3) > 0, "up", "down"))
  d
}
toy_train <- make_toy(400)
toy_test <- make_toy(200)
toy_rf <- randomForest::randomForest(cls ~ ., data = toy_train, importance = TRUE)
rf_imp <- perm_importance_all(toy_rf, toy_test, "cls", reps = 20)
stopifnot("On the forest, column a must be the most important (it drives the class)" =
            is.numeric(rf_imp) && names(which.max(rf_imp)) == "a")
builtin <- randomForest::importance(toy_rf, type = 1)[, 1]
cat("Your ranking:            ", names(sort(rf_imp, decreasing = TRUE)), "\n")
cat("importance(type = 1):    ", names(sort(builtin, decreasing = TRUE)), "\n")
cat("Spearman rank correlation:",
    round(cor(rf_imp[names(builtin)], builtin, method = "spearman"), 2),
    "(reported, not checked: the two measure the drop on different data)\n")
cat("All checks passed\n")
