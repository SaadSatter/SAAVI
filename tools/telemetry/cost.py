def estimate_cost(
    input_tokens: int,
    output_tokens: int,
    input_rate: float,
    output_rate: float,
) -> float:
    return (
        input_tokens * input_rate
        + output_tokens * output_rate
    ) / 1_000_000
