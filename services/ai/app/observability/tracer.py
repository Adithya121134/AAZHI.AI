import time
from typing import Dict, Any, List

class AgentExecutionTracer:
    """Records chronological, auditable traces of agent reasoning and tool executions."""
    def __init__(self):
        self._traces: Dict[str, List[Dict[str, Any]]] = {}

    def start_trace(self, trace_id: str):
        self._traces[trace_id] = []

    def record_step(self, trace_id: str, agent_name: str, action: str, details: Dict[str, Any]):
        if trace_id not in self._traces:
            self._traces[trace_id] = []
        
        self._traces[trace_id].append({
            "step_number": len(self._traces[trace_id]) + 1,
            "agent_name": agent_name,
            "action": action,
            "details": details,
            "timestamp": time.time()
        })

    def get_trace(self, trace_id: str) -> List[Dict[str, Any]]:
        return self._traces.get(trace_id, [])

execution_tracer = AgentExecutionTracer()
