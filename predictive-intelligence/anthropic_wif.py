import os
import anthropic
from anthropic import WorkloadIdentityCredentials

def main():
    if os.environ.get("VOCE_ENABLE_INFERENCE") != "true":
        raise SystemExit("Inference disabled")
    client = anthropic.Anthropic(
        credentials=WorkloadIdentityCredentials(
            identity_token_provider=lambda: os.environ["JWT"],
            federation_rule_id=os.environ["ANTHROPIC_FEDERATION_RULE_ID"],
            organization_id=os.environ["ANTHROPIC_ORGANIZATION_ID"],
            service_account_id=os.environ["ANTHROPIC_SERVICE_ACCOUNT_ID"],
            workspace_id=os.environ["ANTHROPIC_WORKSPACE_ID"],
        ),
        max_retries=0,
        timeout=30.0,
    )
    message = client.messages.create(
        model=os.environ["ANTHROPIC_MODEL"],
        max_tokens=32,
        messages=[{"role": "user", "content": "Reply with OK."}],
    )
    print("Anthropic inference completed:", message.id)

if __name__ == "__main__":
    main()
