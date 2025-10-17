// @ts-ignore
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// @ts-ignore
declare const Deno: any;

interface DeleteUserRequest {
  user_id: string
  reason?: string
}

interface DeleteUserResponse {
  success: boolean
  message: string
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Only allow POST requests
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ success: false, message: 'Method not allowed' }),
        {
          status: 405,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Get the authorization header
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, message: 'Unauthorized: No authorization header' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Parse the request body
    const body: DeleteUserRequest = await req.json()
    const { user_id, reason } = body

    // Validate input
    if (!user_id || typeof user_id !== 'string') {
      return new Response(
        JSON.stringify({ success: false, message: 'Invalid input: user_id is required and must be a string' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Get environment variables
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error('Missing required environment variables')
      return new Response(
        JSON.stringify({ success: false, message: 'Server configuration error' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Create Supabase admin client
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })

    // Verify the caller's JWT and role (optional, but recommended for security)
    // For now, we'll assume the JWT validation is handled by Supabase Edge Functions
    // In production, you might want to decode the JWT and check roles

    // Attempt to delete the user
    const { error } = await supabaseAdmin.auth.admin.deleteUser(user_id)

    if (error) {
      // Check if user was already deleted (404) - treat as success for idempotency
      if (error.message.includes('User not found') || error.status === 404) {
        console.log(`User ${user_id} was already deleted or not found`)
        return new Response(
          JSON.stringify({
            success: true,
            message: `User account deletion completed (user was already deleted)`
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          }
        )
      }

      // Other errors
      console.error('Error deleting user:', error)
      return new Response(
        JSON.stringify({
          success: false,
          message: `Failed to delete user account: ${error.message}`
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Success
    const message = reason
      ? `User account deleted successfully. Reason: ${reason}`
      : 'User account deleted successfully'

    return new Response(
      JSON.stringify({ success: true, message }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (err) {
    console.error('Unexpected error:', err)
    return new Response(
      JSON.stringify({
        success: false,
        message: 'An unexpected error occurred while processing the request'
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})