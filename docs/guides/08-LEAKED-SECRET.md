# A secret leaked

Rotate first. Deleting the commit does not help: copies, forks and caches may already have it. Never write the value
anywhere while doing this.

1. Revoke or replace the secret at the provider.
2. Put the new value in the host's secret store and your ignored local file; redeploy.
3. Check the provider's logs and billing since the leak.
4. Close the GitHub secret scanning alert as revoked.
5. Only then clean history if you still want to: an unpushed commit can be amended; a pushed one needs `git filter-repo`
   and a force push, which your branch rule blocks until you allow it for that moment.
6. Add a scanner rule or a test so it cannot happen again.
