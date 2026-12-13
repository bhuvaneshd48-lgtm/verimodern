"""VeriModern Differential Verification Sandbox."""

from .runner_client import is_docker_available, run_custom_input, run_differential_batch

__all__ = [
    "is_docker_available",
    "run_custom_input",
    "run_differential_batch",
]
