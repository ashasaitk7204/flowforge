import { useCallback, useEffect, useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  MarkerType,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
  type EdgeChange,
  applyNodeChanges,
  applyEdgeChanges,
} from "reactflow";
import "reactflow/dist/style.css";

const STORAGE_KEY = "flowforge-workflow";

type WorkflowSnapshot = {
  nodes: Node[];
  edges: Edge[];
  count: number;
};

function App() {
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [validationMessage, setValidationMessage] = useState("");

  const [history, setHistory] = useState<{
    past: WorkflowSnapshot[];
    present: WorkflowSnapshot;
    future: WorkflowSnapshot[];
  }>({
    past: [],
    present: {
      nodes: [],
      edges: [],
      count: 0,
    },
    future: [],
  });

  const hasLoadedRef = useRef(false);

  const { nodes, edges, count } = history.present;

  const saveToHistory = (newPresent: WorkflowSnapshot) => {
    setHistory((current) => ({
      past: [...current.past, current.present],
      present: newPresent,
      future: [],
    }));
  };

  useEffect(() => {
    const savedWorkflow = localStorage.getItem(STORAGE_KEY);

    if (savedWorkflow) {
      try {
        const parsed = JSON.parse(savedWorkflow);

        setHistory({
          past: [],
          present: {
            nodes: parsed.nodes || [],
            edges: parsed.edges || [],
            count: parsed.count || 0,
          },
          future: [],
        });
      } catch (error) {
        console.error("Failed to load saved workflow:", error);
      }
    }

    hasLoadedRef.current = true;
  }, []);

  useEffect(() => {
    if (!hasLoadedRef.current) return;

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        nodes,
        edges,
        count,
      })
    );
  }, [nodes, edges, count]);

  const addTriggerNode = () => {
    const id = String(count + 1);

    const newNode: Node = {
      id,
      type: "input",
      position: { x: 80 + count * 30, y: 80 + count * 30 },
      data: { label: `Trigger Node ${id}` },
      draggable: true,
    };

    saveToHistory({
      nodes: [...nodes, newNode],
      edges,
      count: count + 1,
    });
  };

  const addActionNode = () => {
    const id = String(count + 1);

    const newNode: Node = {
      id,
      type: "default",
      position: { x: 260 + count * 30, y: 220 + count * 30 },
      data: { label: `Action Node ${id}` },
      draggable: true,
    };

    saveToHistory({
      nodes: [...nodes, newNode],
      edges,
      count: count + 1,
    });
  };

  const onNodesChange = (changes: NodeChange[]) => {
    const updatedNodes = applyNodeChanges(changes, nodes);

    setHistory((current) => ({
      ...current,
      present: {
        ...current.present,
        nodes: updatedNodes,
      },
    }));
  };

  const onEdgesChange = (changes: EdgeChange[]) => {
    const updatedEdges = applyEdgeChanges(changes, edges);

    setHistory((current) => ({
      ...current,
      present: {
        ...current.present,
        edges: updatedEdges,
      },
    }));
  };

  const onConnect = useCallback(
    (params: Connection) => {
      const updatedEdges = addEdge(
        {
          ...params,
          animated: true,
          markerEnd: { type: MarkerType.ArrowClosed },
        },
        edges
      );

      saveToHistory({
        nodes,
        edges: updatedEdges,
        count,
      });
    },
    [nodes, edges, count]
  );

  const onNodeClick = (_event: React.MouseEvent, node: Node) => {
    setSelectedNode(node);
  };

  const deleteSelectedNode = () => {
    if (!selectedNode) return;

    const updatedNodes = nodes.filter((node) => node.id !== selectedNode.id);
    const updatedEdges = edges.filter(
      (edge) =>
        edge.source !== selectedNode.id && edge.target !== selectedNode.id
    );

    saveToHistory({
      nodes: updatedNodes,
      edges: updatedEdges,
      count,
    });

    setSelectedNode(null);
  };

  const updateSelectedNodeLabel = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!selectedNode) return;

    const newLabel = event.target.value;

    const updatedNodes = nodes.map((node) =>
      node.id === selectedNode.id
        ? { ...node, data: { ...node.data, label: newLabel } }
        : node
    );

    setHistory((current) => ({
      ...current,
      present: {
        ...current.present,
        nodes: updatedNodes,
      },
    }));

    setSelectedNode((prev) =>
      prev
        ? {
            ...prev,
            data: { ...prev.data, label: newLabel },
          }
        : null
    );
  };

  const validateWorkflow = () => {
    const hasTrigger = nodes.some((node) =>
      String(node.data?.label ?? "").toLowerCase().includes("trigger")
    );

    if (!hasTrigger) {
      setValidationMessage(
        "Validation Error: At least one Trigger node is required."
      );
      return;
    }

    setValidationMessage("Validation Passed: Workflow contains a Trigger node.");
  };

  const clearWorkflow = () => {
    saveToHistory({
      nodes: [],
      edges: [],
      count: 0,
    });
    setSelectedNode(null);
    setValidationMessage("");
    localStorage.removeItem(STORAGE_KEY);
  };

  const undo = () => {
    setHistory((current) => {
      if (current.past.length === 0) return current;

      const previous = current.past[current.past.length - 1];
      const newPast = current.past.slice(0, current.past.length - 1);

      return {
        past: newPast,
        present: previous,
        future: [current.present, ...current.future],
      };
    });

    setSelectedNode(null);
  };

  const redo = () => {
    setHistory((current) => {
      if (current.future.length === 0) return current;

      const next = current.future[0];
      const newFuture = current.future.slice(1);

      return {
        past: [...current.past, current.present],
        present: next,
        future: newFuture,
      };
    });

    setSelectedNode(null);
  };

  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div
        style={{
          width: "250px",
          backgroundColor: "#f3f4f6",
          borderRight: "1px solid #d1d5db",
          padding: "20px",
          boxSizing: "border-box",
        }}
      >
        <h2>Node Library</h2>

        <button
          onClick={addTriggerNode}
          style={{
            padding: "10px 14px",
            marginBottom: "10px",
            width: "100%",
            cursor: "pointer",
          }}
        >
          Add Trigger Node
        </button>

        <button
          onClick={addActionNode}
          style={{
            padding: "10px 14px",
            marginBottom: "10px",
            width: "100%",
            cursor: "pointer",
          }}
        >
          Add Action Node
        </button>

        <button
          onClick={undo}
          style={{
            padding: "10px 14px",
            marginBottom: "10px",
            width: "100%",
            cursor: "pointer",
          }}
        >
          Undo
        </button>

        <button
          onClick={redo}
          style={{
            padding: "10px 14px",
            marginBottom: "10px",
            width: "100%",
            cursor: "pointer",
          }}
        >
          Redo
        </button>

        <button
          onClick={validateWorkflow}
          style={{
            padding: "10px 14px",
            marginBottom: "10px",
            width: "100%",
            cursor: "pointer",
          }}
        >
          Validate Workflow
        </button>

        <button
          onClick={clearWorkflow}
          style={{
            padding: "10px 14px",
            width: "100%",
            cursor: "pointer",
          }}
        >
          Clear Workflow
        </button>

        {validationMessage && (
          <p
            style={{
              marginTop: "16px",
              fontSize: "14px",
              color: validationMessage.includes("Error") ? "red" : "green",
            }}
          >
            {validationMessage}
          </p>
        )}
      </div>

      <div
        style={{
          flex: 1,
          backgroundColor: "#ffffff",
          padding: "20px",
          boxSizing: "border-box",
        }}
      >
        <h2>Workflow Area</h2>

        <div
          style={{
            width: "100%",
            height: "500px",
            border: "1px solid #d1d5db",
          }}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            fitView
          >
            <Background />
            <MiniMap />
            <Controls />
          </ReactFlow>
        </div>
      </div>

      <div
        style={{
          width: "300px",
          backgroundColor: "#f9fafb",
          borderLeft: "1px solid #d1d5db",
          padding: "20px",
          boxSizing: "border-box",
        }}
      >
        <h2>Configuration</h2>

        {selectedNode ? (
          <div>
            <p>
              <strong>Node ID:</strong> {selectedNode.id}
            </p>
            <p>
              <strong>Type:</strong> {selectedNode.type ?? "default"}
            </p>

            <label
              style={{
                display: "block",
                marginTop: "12px",
                marginBottom: "8px",
                fontWeight: "bold",
              }}
            >
              Label
            </label>

            <input
              type="text"
              value={String(selectedNode.data?.label ?? "")}
              onChange={updateSelectedNodeLabel}
              style={{
                width: "100%",
                padding: "10px",
                boxSizing: "border-box",
                marginBottom: "16px",
              }}
            />

            <button
              onClick={deleteSelectedNode}
              style={{
                padding: "10px 14px",
                backgroundColor: "red",
                color: "white",
                border: "none",
                cursor: "pointer",
              }}
            >
              Delete Node
            </button>
          </div>
        ) : (
          <p>Select a node</p>
        )}
      </div>
    </div>
  );
}

export default App;