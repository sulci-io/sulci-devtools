# A test fixture for "Sulci: Set up this project": an app using the OpenAI SDK, one call through the Responses API.
from openai import OpenAI

client = OpenAI()
print(client.chat.completions.create(model="gpt-4o-mini", messages=[{"role": "user", "content": "Hi"}]))
print(client.responses.create(model="gpt-4o-mini", input="Hi"))
