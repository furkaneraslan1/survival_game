#!/bin/sh
# Install as .git/hooks/pre-push in developer clones. No network operations.
while read -r local_ref local_oid remote_ref remote_oid; do
  if [ "$remote_ref" = refs/heads/live ]; then
    echo 'Live push blocked. Publish only an explicitly approved runtime package.' >&2
    exit 1
  fi
done
exit 0
