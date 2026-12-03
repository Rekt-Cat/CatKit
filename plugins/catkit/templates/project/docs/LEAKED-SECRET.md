# A secret was leaked or may have been

Rotating comes first. Deleting a commit does not help: copies may already exist. Never write the value anywhere.

1. Revoke or replace it at the provider.
2. Put the new value in the host's secret store and your ignored local file; redeploy.
3. Check the provider's logs and billing since the leak.
4. Close the GitHub secret scanning alert, if any, as revoked.
5. Only then clean up: an unpushed commit can be amended; a pushed one needs a history rewrite and a force push, which is
   optional once the value is useless.
6. Add a scanner rule or test so it cannot happen again.
