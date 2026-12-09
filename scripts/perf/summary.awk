# Reads times.tsv (from parse.awk) and prints a Markdown table: the first run right after loading the
# data (before VACUUM), and minimum, median and maximum of the warm runs, in ms with three decimals.
# Run with LC_ALL=C: in a Danish locale macOS' awk reads "0.937" as 0 (decimal comma).
# Used by scripts/perf-analysis.sh.
BEGIN { FS = "\t" }
{
  id = $1
  if (!(id in seen)) { seen[id] = 1; order[++n] = id; title[id] = $8 }
  if ($2 == "cold") { cold[id] = sprintf("%.3f", $4 + 0); coldhf[id] = $5; coldbuf[id] = $6; scans[id] = $7 }
  else { k = ++count[id]; v[id, k] = $4 + 0; warmhf[id] = $5; warmbuf[id] = $6; warmscans[id] = $7 }
}
END {
  print "| # | Query | 1. kørsel (ms) | Varm min (ms) | Varm median (ms) | Varm max (ms) | Varme kørsler | Heap fetches 1. → varm | Buffers varm | Scanninger (varm) |"
  print "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |"
  for (i = 1; i <= n; i++) {
    id = order[i]; c = count[id] + 0
    # insertion sort of the warm values
    for (a = 2; a <= c; a++) {
      x = v[id, a]; b = a - 1
      while (b >= 1 && v[id, b] > x) { v[id, b + 1] = v[id, b]; b-- }
      v[id, b + 1] = x
    }
    if (c == 0) { mn = md = mx = "–" }
    else {
      mn = sprintf("%.3f", v[id, 1]); mx = sprintf("%.3f", v[id, c])
      md = sprintf("%.3f", (c % 2 == 1) ? v[id, (c + 1) / 2] : (v[id, c / 2] + v[id, c / 2 + 1]) / 2)
    }
    printf "| %s | %s | %s | %s | %s | %s | %d | %s → %s | %s | %s |\n", id, title[id], cold[id], mn, md, mx, c, coldhf[id], warmhf[id], warmbuf[id], warmscans[id]
  }
}
