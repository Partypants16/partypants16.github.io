# Lesson 17 starter: k-means in code, a checker for your by-hand run, and the distance rules
#
# Task: write the two steps of k-means, assign_step() and update_step(), and my_kmeans(), which
#   repeats them from your own starting labels until nothing changes. Write my_distance() for
#   the ring data in Tutorial 10, Exercise 1, and let the check test it against the four rules
#   of a distance. A given helper, check_hand_run(), checks the Practice's k-means by hand.
# You need: R 4.6 or later; nothing beyond base R.
# Run the check after your attempt: open this file in RStudio and press Source. The check at
#   the bottom tries your functions on small data of my own and prints "All checks passed".
#   It shows expected answers for those cases, so open it only after you've tried the task.
#
# Credits: starter and check written for this study plan; nothing is copied from the readings.
# The algorithm is ISLR's Algorithm 12.2 (James, Witten, Hastie & Tibshirani, An Introduction
# to Statistical Learning, 2nd ed., section 12.4.1, https://www.statlearning.com/, cited); the
# four distance rules are on the course's Week 9 slide "Basic rules of a distance metric"
# (https://iml.numbat.space/week9/slides.html, cited).

assign_step <- function(x, centres) {
  # x: a numeric matrix, one row per observation; centres: a k-row matrix, one row per centre
  # Returns: an integer vector with one label (1 to k) per row of x: the number of the centre
  #   it is closest to, by (squared) Euclidean distance.

  # TODO (step 1): for each observation, its squared distance to every centre.
  # TODO (step 2): the label is the centre with the smallest distance (which.min()).
  NULL
}

update_step <- function(x, labels, k) {
  # Returns: a k-row matrix whose row j is the mean (centroid) of the observations labelled j.

  # TODO (step 3): for each j in 1..k, colMeans() of the rows of x with label j.
  NULL
}

my_kmeans <- function(x, initial_labels, max_iter = 20) {
  # x: a numeric matrix; initial_labels: your starting labels, one per row (1 to k)
  # Returns: list(cluster = the final labels, centers = the final centroids, iter = passes made)

  # TODO (step 4): start from the centroids of initial_labels; then repeat: assign, update,
  #   until the labels stop changing (or max_iter passes). This is Algorithm 12.2.
  NULL
}

my_distance <- function(a, b) {
  # a, b: two points, each a numeric vector of length 2 (x1, x2), as in Tutorial 10's rings.
  # Returns: one number, the distance you design in Tutorial 10, Exercise 1 (b): one that puts
  #   points on the same ring close together.

  # TODO (step 5): write your distance. The check tests it against the four rules on points
  #   of its own; it can't tell you whether it captures the rings: plot that yourself.
  NULL
}

# ---- Use it: check your k-means by hand (the Practice) ------------------------------------
# Given: check_hand_run() runs R's kmeans() (Lloyd's algorithm, the one you do by hand) from the
# centroids of your initial labels, and says whether it ends with the same clusters as yours
# (cluster numbers may be swapped). It can't check your working, only where you ended up.
check_hand_run <- function(points, initial_labels, final_labels) {
  k <- length(unique(initial_labels))
  start <- t(sapply(sort(unique(initial_labels)),
                    function(j) colMeans(points[initial_labels == j, , drop = FALSE])))
  res <- tryCatch(kmeans(points, centers = start, algorithm = "Lloyd", iter.max = 50),
                  error = function(e) NULL)
  if (is.null(res)) {
    cat("kmeans() couldn't run from those starting labels (a cluster went empty)\n")
    return(invisible(FALSE))
  }
  tab <- table(final_labels, res$cluster)
  same <- nrow(tab) == ncol(tab) && all(rowSums(tab > 0) == 1) && all(colSums(tab > 0) == 1)
  cat(if (same) "Your by-hand run ends with the same clusters as kmeans()\n"
      else "kmeans() ends with different clusters: go through your steps again\n")
  invisible(same)
}

# TODO (step 6): type in the Practice's six points yourself (ISLR 12, Exercise 3) as a 6 x 2
#   matrix, your random initial labels, and your labels when the algorithm stopped. Then
#   Source again: the line below checks them.
hand_points <- NULL          # e.g. matrix(c(...), ncol = 2, byrow = TRUE)
hand_initial <- NULL         # e.g. c(1, 2, ...)
hand_final <- NULL
if (!is.null(hand_points)) {
  check_hand_run(hand_points, hand_initial, hand_final)
} else {
  cat("By-hand check skipped: fill in hand_points, hand_initial and hand_final (step 6)\n")
}


# ===== Self-check: open it only after you've tried the task =================================
# Small data of my own. assign_step() and update_step() are checked on hand-worked cases,
# my_kmeans() against R's kmeans() from the same start, my_distance() against the four rules.
same_partition <- function(a, b) {
  tab <- table(a, b)
  length(a) == length(b) && nrow(tab) == ncol(tab) &&
    all(rowSums(tab > 0) == 1) && all(colSums(tab > 0) == 1)
}

ctr <- rbind(c(0, 0), c(6, 0), c(0, 6))
pts <- rbind(c(1, 1), c(5, 1), c(1, 5), c(4, 0), c(0, 4), c(2, 2))
lab <- assign_step(pts, ctr)
stopifnot("assign_step() must return one label per row: it returns NULL or the wrong length (steps 1-2)" =
            is.numeric(lab) && length(lab) == nrow(pts))
stopifnot("assign_step() gives a point the wrong centre: with centres (0,0), (6,0), (0,6), the points (1,1), (5,1), (1,5), (4,0), (0,4), (2,2) belong to centres 1, 2, 3, 2, 3, 1" =
            all(lab == c(1, 2, 3, 2, 3, 1)))

upd <- update_step(rbind(c(0, 0), c(2, 2), c(4, 0), c(6, 2), c(3, 9)), c(1, 1, 2, 2, 3), 3)
stopifnot("update_step() must return a k-row matrix: it returns NULL or the wrong shape (step 3)" =
            is.matrix(upd) && nrow(upd) == 3 && ncol(upd) == 2)
stopifnot("update_step() gives the wrong centroids: (0,0) and (2,2) average to (1,1); (4,0) and (6,2) to (5,1); (3,9) alone stays (3,9)" =
            isTRUE(all.equal(unname(upd), rbind(c(1, 1), c(5, 1), c(3, 9)))))
cat("assign_step() and update_step(): checks passed\n")

grid8 <- rbind(c(1, 1), c(2, 1), c(1, 2), c(2, 2), c(6, 5), c(7, 5), c(6, 6), c(7, 6))
run8 <- my_kmeans(grid8, c(1, 2, 1, 2, 1, 2, 1, 2))
stopifnot("my_kmeans() must return a list with $cluster and $centers (step 4)" =
            is.list(run8) && !is.null(run8$cluster) && !is.null(run8$centers))
stopifnot("my_kmeans() on my 8-point grid should end with the two squares of four points as the clusters" =
            same_partition(run8$cluster, rep(1:2, each = 4)))

set.seed(1717)
blobs <- rbind(matrix(rnorm(30, 0, 0.7), ncol = 2), matrix(rnorm(30, 4, 0.7), ncol = 2),
               cbind(rnorm(15, 0, 0.7), rnorm(15, 5, 0.7)))
start <- sample(rep(1:3, length.out = nrow(blobs)))
mine <- my_kmeans(blobs, start, max_iter = 50)
start_centres <- t(sapply(1:3, function(j) colMeans(blobs[start == j, ])))
ref <- kmeans(blobs, centers = start_centres, algorithm = "Lloyd", iter.max = 50)
stopifnot("my_kmeans() ends with different clusters from kmeans() (Lloyd's algorithm) started at the same centroids" =
            is.list(mine) && same_partition(mine$cluster, ref$cluster))
cat("my_kmeans(): checks passed\n")

set.seed(1010)
dpts <- matrix(runif(24, -3, 3), ncol = 2)   # 12 points of my own
d1 <- my_distance(dpts[1, ], dpts[2, ])
stopifnot("my_distance() must return one number: it returns NULL (step 5)" =
            is.numeric(d1) && length(d1) == 1 && !is.na(d1))
n <- nrow(dpts)
D <- matrix(0, n, n)
for (i in 1:n) for (j in 1:n) D[i, j] <- my_distance(dpts[i, ], dpts[j, ])
stopifnot("Rule 1 fails: a distance can't be negative" = all(D >= -1e-12))
stopifnot("Rule 2 fails: the distance from a point to itself must be 0" = all(abs(diag(D)) < 1e-12))
stopifnot("Rule 3 fails: the distance from A to B must equal the distance from B to A" =
            isTRUE(all.equal(D, t(D))))
tri_ok <- TRUE
for (i in 1:n) for (j in 1:n) for (k in 1:n) if (D[i, j] > D[i, k] + D[k, j] + 1e-9) tri_ok <- FALSE
stopifnot("Rule 4 fails: going via a third point can never be shorter (the triangle inequality)" = tri_ok)
cat("my_distance(): the four rules hold on my 12 points\n")
cat("All checks passed\n")
