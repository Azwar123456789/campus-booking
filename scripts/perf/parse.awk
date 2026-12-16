# Turns psql EXPLAIN (ANALYZE, BUFFERS) output into one tab-separated line per "### <id>" block:
# id, phase, run, execution ms, heap fetches, top-node buffers, scans used, description.
# Plain POSIX awk, so it runs with macOS' own awk. Used by scripts/perf-analysis.sh.
function flush() {
  if (id != "" && ms != "")
    printf "%s\t%s\t%s\t%s\t%d\t%s\t%s\t%s\n", id, phase, run, ms, hf, buf, scans, title
  ms = ""; hf = 0; buf = ""; scans = ""
}
/^### / {
  flush()
  id = $2
  title = substr($0, length("### " $2 " ") + 1)
  next
}
/Execution Time:/ { ms = $(NF - 1); next }
/Heap Fetches:/ { hf += $NF }
/Buffers:/ {
  if (buf == "") { b = $0; sub(/^[ \t]*Buffers:[ \t]*/, "", b); buf = b }
}
{
  line = $0
  while (match(line, /(Parallel )?(Seq Scan|Index Only Scan|Index Scan Backward|Index Scan|Bitmap Heap Scan|Bitmap Index Scan) (using [^ ]+ )?on [A-Za-z_"]+/)) {
    s = substr(line, RSTART, RLENGTH)
    gsub(/"/, "", s)
    if (index(scans, s) == 0) scans = (scans == "" ? s : scans "; " s)
    line = substr(line, RSTART + RLENGTH)
  }
}
END { flush() }
