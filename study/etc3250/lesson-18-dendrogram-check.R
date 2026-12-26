# Lesson 18 starter: hierarchical clustering in code, and a checker for your dendrograms
#
# Task: write linkage_between(), the dissimilarity between two clusters under complete,
#   single or average linkage, and my_hclust(), which merges clusters one pair at a time and
#   records the height of every merge. A given helper, check_dendrogram(), checks the fusion
#   heights and clusters you get by hand in the Practice.
# You need: R 4.6 or later; nothing beyond base R.
# Run the check after your attempt: open this file in RStudio and press Source. The check at
#   the bottom compares your functions with R's hclust() on dissimilarities of my own and prints
#   "All checks passed". It shows hclust()'s heights when yours differ, so open it only after
#   you've tried the task.
#
# Credits: starter and check written for this study plan; nothing is copied from the readings.
# The algorithm is ISLR's Algorithm 12.3 and its linkage table (James, Witten, Hastie &
# Tibshirani, An Introduction to Statistical Learning, 2nd ed., section 12.4.2,
# https://www.statlearning.com/, cited).

linkage_between <- function(D, A, B, linkage) {
  # D: a full n x n dissimilarity matrix; A, B: the row numbers of two clusters' members
  # linkage: "complete", "single" or "average"
  # Returns: one number, the dissimilarity between the two clusters.

  # TODO (step 1): look at the block D[A, B] of every pairwise dissimilarity between the two
  #   clusters; complete linkage takes the largest, single the smallest, average the mean.
  NULL
}

my_hclust <- function(D, linkage, k = 2) {
  # D: a full n x n dissimilarity matrix (as.matrix(dist(x)) or one you type in)
  # Returns: list(height = the n - 1 fusion heights in the order the merges happen,
  #               cluster = one label per observation at the moment k clusters remain)

  # TODO (step 2): start with every observation in a cluster of its own (a list of row numbers).

  # TODO (step 3): find the pair of clusters with the smallest linkage_between(); its value is
  #   the next fusion height; merge the two into one cluster.

  # TODO (step 4): repeat step 3 until one cluster is left, and keep the labels from the moment
  #   only k clusters remained.
  NULL
}

# ---- Use it: check your dendrograms by hand (the Practice) --------------------------------
# Given: check_dendrogram() compares your hand-worked fusion heights (smallest first) and your
# clusters (when k remain) with hclust() and cutree() on the same dissimilarities. Cluster
# numbers may be swapped. It can't check your sketch, only the numbers.
check_dendrogram <- function(D, my_heights, my_clusters, method, k = 2) {
  h <- hclust(as.dist(D), method = method)
  heights_ok <- length(my_heights) == length(h$height) &&
    isTRUE(all.equal(sort(my_heights), sort(h$height), tolerance = 1e-6))
  tab <- table(my_clusters, cutree(h, k))
  groups_ok <- length(my_clusters) == nrow(D) && nrow(tab) == ncol(tab) &&
    all(rowSums(tab > 0) == 1) && all(colSums(tab > 0) == 1)
  cat(method, "linkage:",
      if (heights_ok) "heights match hclust()" else "heights differ from hclust(): redo the merges",
      "|", if (groups_ok) paste(k, "clusters match cutree()") else
        paste("your", k, "clusters differ from cutree()"), "\n")
  invisible(heights_ok && groups_ok)
}

# TODO (step 5): type in the Practice's 4 x 4 dissimilarity matrix yourself (ISLR 12,
#   Exercise 2) as a full symmetric matrix with 0 on the diagonal, then your fusion heights
#   and your two clusters for complete and for single linkage. Source again to check them.
hand_D <- NULL                 # e.g. matrix(c(...), nrow = 4, byrow = TRUE)
hand_heights_complete <- NULL  # three heights
hand_clusters_complete <- NULL # four labels, e.g. c(1, 1, 2, 2)
hand_heights_single <- NULL
hand_clusters_single <- NULL
if (!is.null(hand_D)) {
  check_dendrogram(hand_D, hand_heights_complete, hand_clusters_complete, "complete")
  check_dendrogram(hand_D, hand_heights_single, hand_clusters_single, "single")
} else {
  cat("Dendrogram check skipped: fill in hand_D and your answers (step 5)\n")
}


# ===== Self-check: open it only after you've tried the task =================================
# Dissimilarities of my own: a 5 x 5 matrix with no ties, and 9 random points. Your heights
# and clusters are compared with hclust() and cutree(); the merging itself is never shown.
same_partition <- function(a, b) {
  tab <- table(a, b)
  length(a) == length(b) && nrow(tab) == ncol(tab) &&
    all(rowSums(tab > 0) == 1) && all(colSums(tab > 0) == 1)
}

D5 <- matrix(c(0.00, 0.21, 0.62, 0.55, 0.90,
               0.21, 0.00, 0.48, 0.73, 0.66,
               0.62, 0.48, 0.00, 0.35, 0.81,
               0.55, 0.73, 0.35, 0.00, 0.27,
               0.90, 0.66, 0.81, 0.27, 0.00), nrow = 5, byrow = TRUE)

lb <- linkage_between(D5, c(1, 2), c(4, 5), "complete")
stopifnot("linkage_between() must return one number: it returns NULL (step 1)" =
            is.numeric(lb) && length(lb) == 1)
stopifnot("Complete linkage between {1, 2} and {4, 5} should be the largest of 0.55, 0.90, 0.73, 0.66" =
            isTRUE(all.equal(lb, 0.90)))
stopifnot("Single linkage between {1, 2} and {4, 5} should be the smallest of the four" =
            isTRUE(all.equal(linkage_between(D5, c(1, 2), c(4, 5), "single"), 0.55)))
stopifnot("Average linkage between {1, 2} and {4, 5} should be the mean of the four" =
            isTRUE(all.equal(linkage_between(D5, c(1, 2), c(4, 5), "average"), mean(c(0.55, 0.90, 0.73, 0.66)))))
cat("linkage_between(): checks passed\n")

set.seed(1818)
D9 <- as.matrix(dist(matrix(rnorm(18), ncol = 2)))
for (m in c("complete", "single", "average")) {
  for (D in list(D5, D9)) {
    mine <- my_hclust(D, m, k = 2)
    stopifnot("my_hclust() must return a list with $height and $cluster (steps 2-4)" =
                is.list(mine) && is.numeric(mine$height) && !is.null(mine$cluster))
    ref <- hclust(as.dist(D), method = m)
    if (!isTRUE(all.equal(mine$height, ref$height))) {
      cat(m, "linkage on a", nrow(D), "point set: yours", round(mine$height, 3),
          "| hclust()", round(ref$height, 3), "\n")
    }
    stopifnot("Fusion heights differ from hclust()'s (printed above): check the linkage and which pair you merge" =
                isTRUE(all.equal(mine$height, ref$height)))
    stopifnot("Your 2 clusters differ from cutree(hclust(), 2)" = same_partition(mine$cluster, cutree(ref, 2)))
    stopifnot("Your 3 clusters differ from cutree(hclust(), 3)" =
                same_partition(my_hclust(D, m, k = 3)$cluster, cutree(ref, 3)))
  }
  cat("my_hclust() with", m, "linkage: checks passed\n")
}
cat("All checks passed\n")
