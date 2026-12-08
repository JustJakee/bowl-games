import { useState } from "react";
import { Alert, Button, CircularProgress, Link, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { sendSupportRequest, SUPPORT_CATEGORIES, SUPPORT_EMAIL, SupportDeliveryError } from "./contactSupport";

export default function ContactSupportForm({ initialEmail = "", username = "" }) {
  const [category, setCategory] = useState(SUPPORT_CATEGORIES[0]);
  const [email, setEmail] = useState(initialEmail);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState(null);
  const clearStatus = () => {
    setStatus("idle");
    setError(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setError(null);
    try {
      await sendSupportRequest({ category, email, message, username });
      setMessage("");
      setStatus("success");
    } catch (submitError) {
      setError(submitError);
      setStatus("error");
    }
  };

  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h2" fontWeight={800}>Contact Support</Typography>
      <Typography variant="body2" color="text.secondary">
        Send us a question, issue, or suggestion. We will reply by email.
      </Typography>
      <Stack component="form" spacing={2} onSubmit={handleSubmit}>
        <TextField
          select label="Category" required fullWidth disabled={status === "sending"} value={category}
          onChange={(event) => { setCategory(event.target.value); clearStatus(); }}
        >
          {SUPPORT_CATEGORIES.map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
        </TextField>
        <TextField
          label="Reply email" type="email" autoComplete="email" required fullWidth disabled={status === "sending"}
          value={email} onChange={(event) => { setEmail(event.target.value); clearStatus(); }}
        />
        {username ? <TextField label="Username" value={username} fullWidth slotProps={{ input: { readOnly: true } }} /> : null}
        <TextField
          label="Message" required fullWidth multiline minRows={4} disabled={status === "sending"}
          slotProps={{ htmlInput: { maxLength: 5000 } }}
          value={message} onChange={(event) => { setMessage(event.target.value); clearStatus(); }}
        />
        <Button type="submit" variant="contained" disabled={status === "sending"} sx={{ alignSelf: "flex-start" }}>
          {status === "sending" ? <CircularProgress size={22} color="inherit" aria-label="Sending support request" /> : "Send request"}
        </Button>
      </Stack>
      {status === "success" ? <Alert severity="success" role="status">Your support request was submitted.</Alert> : null}
      {status === "error" ? (
        <Alert severity="error" role="alert">
          {error?.message || "Your request could not be sent. Please try again."}
          {error instanceof SupportDeliveryError ? (
            <div><Link href={`mailto:${SUPPORT_EMAIL}`}>Email {SUPPORT_EMAIL}</Link></div>
          ) : null}
        </Alert>
      ) : null}
    </Stack>
  );
}
