# Maestro end-to-end flows

Not run yet: they need a development build on a simulator or phone (the cloud workspace has neither).

    eas build --profile development --platform android   # or ios
    maestro test .maestro/

Selectors use visible text and accessibility labels (`id:` matches the field label). All data is synthetic (TEST-… numbers).
